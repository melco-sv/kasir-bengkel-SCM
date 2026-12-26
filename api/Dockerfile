FROM rust:1-slim-bookworm AS bangun
WORKDIR /src
# Paket dibangun lebih dulu supaya perubahan kode tidak mengulang semuanya.
COPY Cargo.toml Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && touch src/lib.rs && cargo build --release --locked
COPY src src
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

FROM debian:bookworm-slim
COPY --from=bangun /src/target/release/scm-api /usr/local/bin/scm-api
RUN useradd --uid 10001 --no-create-home kasir \
    && mkdir -p /data/foto /data/pengaturan && chown -R kasir:kasir /data
ENV API_HOST=0.0.0.0 \
    API_PORT=8081 \
    UPLOAD_DIR=/data/foto \
    PRINTER_FILE=/data/pengaturan/printer.json \
    BACKUP_DIR=/cadangan
USER kasir
# API menutup koneksinya dengan rapi saat menerima SIGINT.
STOPSIGNAL SIGINT
CMD ["scm-api"]
