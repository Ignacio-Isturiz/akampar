FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app
COPY migrations ./migrations
COPY alembic.ini .

# El API no corre como root
RUN useradd --system --no-create-home akampar
USER akampar

EXPOSE 8000

# Producción por defecto; en desarrollo compose lo sobrescribe con `fastapi dev`
CMD ["sh", "-c", "alembic upgrade head && exec fastapi run app/main.py --port 8000"]
