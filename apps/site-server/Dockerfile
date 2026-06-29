# syntax=docker/dockerfile:1
# Multi-stage build for the Go static-site server -> distroless static image.
# Build context is apps/site-server: docker build -f apps/site-server/Dockerfile apps/site-server

# ---- build ----
FROM golang:1.26-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN CGO_ENABLED=0 GOOS=linux go build -trimpath -ldflags="-s -w" -o /out/site-server ./cmd/site-server

# ---- runtime ----
FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/site-server /site-server
EXPOSE 8080
USER nonroot:nonroot
ENTRYPOINT ["/site-server"]
