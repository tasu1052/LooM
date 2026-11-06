"""퍼스널 컬러 진단: facer 마스킹(RGB-M) + ConvNeXt 12톤 분류 (Jira -44).

PersonalColorStudio 의 predict.py · face_masking.py 추론 경로를 이식했다.
추론 입력은 학습 변형과 같은 마스킹·크롭을 거쳐야 하며, 어떤 변형인지는
체크포인트의 data_variant 를 따른다 — RGB-M(얼굴+머리) 또는 RGB-M-skin(피부만).
사진은 메모리에서만 다루고 저장하지 않는다 (#39).
"""

import io
import json
import time
from pathlib import Path

# 모델 클래스(이탈리아어 시즌명) → docs/API.md 4장 PersonalColor 12톤
MODEL_CLASS_TO_PERSONAL_COLOR = {
    "primavera_bright": "SPRING_BRIGHT",
    "primavera_light": "SPRING_LIGHT",
    "primavera_warm": "SPRING_WARM",
    "estate_cool": "SUMMER_COOL",
    "estate_light": "SUMMER_LIGHT",
    "estate_soft": "SUMMER_SOFT",
    "autunno_deep": "AUTUMN_DEEP",
    "autunno_soft": "AUTUMN_SOFT",
    "autunno_warm": "AUTUMN_WARM",
    "inverno_bright": "WINTER_BRIGHT",
    "inverno_cool": "WINTER_COOL",
    "inverno_deep": "WINTER_DEEP",
}

# BE 가 personal_color_diagnoses.failure_code 로 저장하는 값 (docs/api/color.md BE↔AI 절)
FACE_NOT_FOUND = "FACE_NOT_FOUND"
MULTIPLE_FACES = "MULTIPLE_FACES"
LOW_QUALITY = "LOW_QUALITY"
INVALID_IMAGE = "INVALID_IMAGE"

LAPA_LABELS = ["background", "face", "rb", "lb", "re", "le", "nose", "ulip", "imouth", "llip", "hair"]
SUPPORTED_VARIANTS = ("RGB-M", "RGB-M-skin")


def foreground_mask(seg, data_variant: str):
    """LaPa argmax 라벨맵 → 전경 마스크. RGB-M 은 배경만 제외(얼굴+머리),
    RGB-M-skin 은 머리카락까지 제외해 피부·이목구비만 남긴다."""
    mask = seg.ne(0)  # facer_mask_profile.json 의 argmax 정책
    if data_variant == "RGB-M-skin":
        mask = mask & seg.ne(LAPA_LABELS.index("hair"))
    return mask
DETECTOR_FILE = "mobilenet0.25_Final.pth"
PARSER_FILE = "face_parsing.farl.lapa.main_ema_136500_jit191.pt"
MIN_MASK_PIXELS = 100  # 원본 파이프라인과 동일한 품질 하한
MIN_WORKING_SIDE = 64


class DiagnosisFailure(Exception):
    """사진 쪽 문제로 진단을 끝내지 못한 경우. BE 는 FAILED + code 로 기록한다."""

    def __init__(self, code: str, message: str):
        super().__init__(message)
        self.code = code
        self.message = message


class ColorDiagnoser:
    """가중치를 한 번 로드해 두고 diagnose() 를 반복 호출한다."""

    def __init__(self, checkpoint: str, facer_weights_dir: str, device: str = "auto"):
        import facer
        import torch

        torch.set_num_threads(4)
        if device not in ("auto", "cpu", "cuda"):
            raise RuntimeError(f"COLOR_DEVICE 는 auto|cpu|cuda 만 가능: {device}")
        use_cuda = torch.cuda.is_available() if device == "auto" else device == "cuda"
        if device == "cuda" and not torch.cuda.is_available():
            raise RuntimeError("COLOR_DEVICE=cuda 이지만 CUDA 를 쓸 수 없습니다")
        self.device = torch.device("cuda" if use_cuda else "cpu")

        weights = Path(facer_weights_dir)
        missing = [n for n in (DETECTOR_FILE, PARSER_FILE) if not (weights / n).is_file()]
        if missing:
            raise RuntimeError(f"FACER 가중치 없음: {weights} 에 {missing}. FACER_WEIGHTS_DIR 확인")
        self.detector = facer.face_detector(
            "retinaface/mobilenet", device=self.device, model_path=str(weights / DETECTOR_FILE), threshold=0.8
        ).eval()
        # TorchScript 의 Windows fopen 이 한글 경로를 거부해 파일 버퍼로 로드한다 (원본과 동일)
        from facer.face_parsing.farl import FaRLFaceParser, pretrain_settings

        parser_device = self.device

        class _LocalPathParser(FaRLFaceParser):
            def __init__(parser_self):
                torch.nn.Module.__init__(parser_self)
                parser_self.net = torch.jit.load(
                    io.BytesIO((weights / PARSER_FILE).read_bytes()), map_location=parser_device
                )
                parser_self.conf_name = "lapa/448"
                parser_self.device = parser_device
                parser_self.setting = pretrain_settings["lapa/448"]
                parser_self.label_names = parser_self.setting["label_names"]

            def forward_warped(parser_self, images, return_preds: bool = True):
                # grid_sample 보간 오차로 warp 결과 최대값이 1.0을 미세하게 넘으면(예: 1.0000001)
                # facer 의 unify_image_dtype 이 uint8 분기로 빠져 AssertionError 가 난다.
                # 255 픽셀이 있는 모든 사진에서 재현되므로 [0,1] 로 클램프해 보정한다.
                if images.is_floating_point():
                    images = images.clamp(0.0, 1.0)
                return super().forward_warped(images, return_preds)

        self.parser = _LocalPathParser().to(self.device).eval()
        if list(self.parser.label_names) != LAPA_LABELS:
            raise RuntimeError("FACER LaPa 라벨 순서가 예상과 다릅니다")

        self.checkpoint_path = Path(checkpoint)
        if not self.checkpoint_path.is_file():
            raise RuntimeError(f"체크포인트 없음: {self.checkpoint_path}. COLOR_CHECKPOINT 확인")
        saved = torch.load(self.checkpoint_path, map_location="cpu", weights_only=True)
        if not isinstance(saved, dict) or not all(
            k in saved for k in ("classes", "model", "model_state_dict")
        ):
            raise RuntimeError("체크포인트에 classes/model/model_state_dict 메타데이터가 필요합니다")
        self.classes = list(saved["classes"])
        unmapped = [c for c in self.classes if c not in MODEL_CLASS_TO_PERSONAL_COLOR]
        if unmapped:
            raise RuntimeError(f"PersonalColor 로 매핑할 수 없는 클래스: {unmapped}")

        info_path = self.checkpoint_path.parent / "model_info.json"
        info = json.loads(info_path.read_text(encoding="utf-8")) if info_path.exists() else {}
        if info.get("classes", self.classes) != self.classes:
            raise RuntimeError("체크포인트와 model_info.json 의 클래스 순서가 다릅니다")
        self.data_variant = str(saved.get("data_variant", info.get("data_variant", "RGB-M")))
        if self.data_variant not in SUPPORTED_VARIANTS:
            raise RuntimeError(f"지원하지 않는 data_variant: {self.data_variant} (지원: {SUPPORTED_VARIANTS})")
        self.image_size = int(saved.get("img_size", info.get("img_size", 224)))
        mean = list(info.get("normalization_mean", [0.485, 0.456, 0.406]))
        std = list(info.get("normalization_std", [0.229, 0.224, 0.225]))
        self.model_version = self.checkpoint_path.parent.name

        import timm
        from torchvision import transforms

        model = timm.create_model(str(saved["model"]), pretrained=False, num_classes=len(self.classes))
        state = saved["model_state_dict"]
        # 학습 측 TimmModel 래퍼가 붙인 "model." 접두사 제거
        state = {k.removeprefix("model."): v for k, v in state.items()}
        model.load_state_dict(state, strict=True)
        del saved
        self.model = model.to(self.device).eval()
        self.transform = transforms.Compose(
            [
                transforms.Resize((self.image_size, self.image_size)),
                transforms.ToTensor(),
                transforms.Normalize(mean, std),
            ]
        )

    def diagnose(self, data: bytes) -> tuple[str, float]:
        """사진 1장 → (PersonalColor, confidence 0~1). 실패는 DiagnosisFailure."""
        masked = self._mask(self._decode(data))
        return self._classify(masked)

    def _decode(self, data: bytes):
        from PIL import Image, ImageOps, UnidentifiedImageError

        try:
            image = Image.open(io.BytesIO(data))
            image.load()
        except (UnidentifiedImageError, OSError) as error:
            raise DiagnosisFailure(INVALID_IMAGE, "이미지 파일을 읽을 수 없습니다.") from error
        return ImageOps.exif_transpose(image).convert("RGB")

    def _mask(self, image):
        """data_variant 전경만 남기고(배경 0) 전경 박스로 크롭 — RGB-M(얼굴+머리) | RGB-M-skin(피부만)."""
        import numpy as np
        import torch
        from PIL import Image

        working = image.copy()
        working.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
        if min(working.size) < MIN_WORKING_SIDE:
            raise DiagnosisFailure(LOW_QUALITY, "사진이 너무 길거나 좁습니다. 얼굴 주변을 잘라서 다시 올려 주세요.")
        inputs = torch.from_numpy(np.array(working, copy=True)).permute(2, 0, 1).unsqueeze(0).to(self.device)
        with torch.inference_mode():
            faces = self.detector(inputs)
            count = len(faces["scores"])
            if count == 0:
                raise DiagnosisFailure(FACE_NOT_FOUND, "얼굴을 찾지 못했습니다. 밝은 곳에서 촬영한 정면 사진을 사용해 주세요.")
            if count != 1:
                raise DiagnosisFailure(MULTIPLE_FACES, f"얼굴이 {count}개 감지되었습니다. 한 사람만 나온 사진을 올려 주세요.")
            faces = self.parser(inputs, faces)
        logits = faces["seg"]["logits"][0]
        mask = foreground_mask(logits.argmax(0), self.data_variant).cpu().numpy()
        rgb = np.asarray(working)
        yy, xx = np.nonzero(mask)
        if len(xx) < MIN_MASK_PIXELS:
            raise DiagnosisFailure(LOW_QUALITY, "얼굴 마스크가 너무 작습니다. 얼굴이 크게 나온 사진을 사용해 주세요.")
        box = (int(xx.min()), int(yy.min()), int(xx.max()) + 1, int(yy.max()) + 1)
        return Image.fromarray(np.where(mask[..., None], rgb, 0).astype(np.uint8)).crop(box)

    def _classify(self, masked) -> tuple[str, float]:
        import torch

        inputs = self.transform(masked).unsqueeze(0).to(self.device)
        with torch.inference_mode():
            logits = self.model(inputs)
        if logits.shape != (1, len(self.classes)) or not torch.isfinite(logits).all():
            raise RuntimeError("모델이 유효하지 않은 로짓을 반환했습니다")
        probabilities = torch.softmax(logits.float(), dim=1)[0]
        confidence, index = probabilities.max(dim=0)
        # confidence 는 DECIMAL(5,4) 0~1 (#38)
        return MODEL_CLASS_TO_PERSONAL_COLOR[self.classes[int(index)]], round(float(confidence), 4)


_diagnoser: ColorDiagnoser | None = None


def get_diagnoser() -> ColorDiagnoser:
    """첫 요청에서 1회 로드. 실패 시 RuntimeError 그대로 올려 요청이 명확히 실패하게 한다."""
    global _diagnoser
    if _diagnoser is None:
        from app.core.config import settings
        from app.core.metrics import MODEL_INFO, MODEL_LOAD_SECONDS

        started = time.perf_counter()
        _diagnoser = ColorDiagnoser(settings.color_checkpoint, settings.facer_weights_dir, settings.color_device)
        MODEL_LOAD_SECONDS.set(time.perf_counter() - started)
        MODEL_INFO.labels(model_version=_diagnoser.model_version).set(1)
    return _diagnoser
