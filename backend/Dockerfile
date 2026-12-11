FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Versiones y hashes fijados (requirements.lock). Solo paquetes ya compilados, salvo http-ece,
# que no publica ninguno.
COPY requirements.lock .
RUN pip install --no-cache-dir --require-hashes --only-binary :all: --no-binary http-ece -r requirements.lock

COPY app ./app
COPY migrations ./migrations
COPY alembic.ini .

# El API no corre como root
RUN useradd --system --no-create-home akampar
USER akampar

EXPOSE 8000

# Producción por defecto; en desarrollo compose lo sobrescribe con `fastapi dev`
CMD ["sh", "-c", "alembic upgrade head && exec fastapi run app/main.py --port 8000"]
