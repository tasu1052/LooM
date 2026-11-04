FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
# 운영 EC2 에는 GPU 가 없다. 기본 PyPI 의 Linux torch 는 CUDA 포함(수 GB)이라 CPU 전용 인덱스를 함께 지정한다
# (같은 버전이면 +cpu 빌드가 우선 선택됨)
# pyfacer 가 끌어오는 opencv-python 은 GUI 라이브러리(libxcb, libGL)를 요구해 slim 이미지에서 import 가 실패한다.
# 서버에선 화면이 필요 없으므로 같은 버전의 headless 빌드로 바꾼다
RUN pip install --no-cache-dir -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu \
 && CV_VERSION="$(pip show opencv-python | awk '/^Version:/{print $2}')" \
 && pip uninstall -y opencv-python \
 && pip install --no-cache-dir "opencv-python-headless==${CV_VERSION}"
COPY app ./app

EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
