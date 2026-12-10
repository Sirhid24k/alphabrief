# AlphaBrief chain service: read-only Bittensor reads. No wallet, no keys.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /srv

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY app ./app

# Run as an unprivileged user. The SDK keeps a small cache in the home directory.
RUN useradd --create-home --uid 10001 appuser
USER appuser

ENV BT_NETWORK=finney \
    PORT=10000
EXPOSE 10000

# Render sets PORT. Requests are logged by the app itself, as JSON.
CMD ["sh", "-c", "exec uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-10000} --no-access-log"]
