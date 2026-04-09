from __future__ import annotations

from dataclasses import dataclass
from pathlib import PurePosixPath
from typing import Any, BinaryIO, Optional
from urllib.parse import quote

from app.config import settings


class StorageError(RuntimeError):
    """Raised when storage configuration or requests fail."""


@dataclass(slots=True)
class StoredObject:
    bucket: str
    key: str
    url: Optional[str] = None


class StorageService:
    """Minimal MinIO/S3 wrapper used by upload and thumbnail plumbing."""

    def __init__(
        self,
        *,
        bucket: Optional[str] = None,
        endpoint: Optional[str] = None,
        access_key: Optional[str] = None,
        secret_key: Optional[str] = None,
        secure: Optional[bool] = None,
        client: Optional[Any] = None,
    ) -> None:
        self.bucket = bucket or settings.minio_bucket
        self.endpoint = endpoint or settings.minio_endpoint
        self.access_key = access_key or settings.minio_access_key
        self.secret_key = secret_key or settings.minio_secret_key
        self.secure = settings.minio_secure if secure is None else secure

        if not self.bucket:
            raise StorageError("MinIO bucket is not configured.")
        if not self.endpoint:
            raise StorageError("MinIO endpoint is not configured.")
        if not self.access_key:
            raise StorageError("MinIO access key is not configured.")
        if not self.secret_key:
            raise StorageError("MinIO secret key is not configured.")

        self._endpoint_url = self._normalize_endpoint(self.endpoint, self.secure)
        if client is not None:
            self.client = client
        else:
            try:
                import boto3
                from botocore.config import Config
            except ModuleNotFoundError as exc:
                raise StorageError(
                    "boto3 is not installed in this environment; provide a client "
                    "instance when constructing StorageService."
                ) from exc

            self.client = boto3.client(
                "s3",
                endpoint_url=self._endpoint_url,
                aws_access_key_id=self.access_key,
                aws_secret_access_key=self.secret_key,
                config=Config(signature_version="s3v4"),
                region_name="us-east-1",
            )

    @staticmethod
    def _normalize_endpoint(endpoint: str, secure: bool) -> str:
        if endpoint.startswith("http://") or endpoint.startswith("https://"):
            return endpoint.rstrip("/")
        scheme = "https" if secure else "http"
        return f"{scheme}://{endpoint.rstrip('/')}"

    @staticmethod
    def build_thumbnail_key(source_key: str) -> str:
        path = PurePosixPath(source_key)
        if not path.suffix:
            return f"{source_key.rstrip('/')}-thumb"
        return str(path.with_name(f"{path.stem}-thumb{path.suffix}"))

    def ensure_bucket(self) -> None:
        try:
            self.client.head_bucket(Bucket=self.bucket)
        except Exception as exc:
            error_code = str(getattr(exc, "response", {}).get("Error", {}).get("Code", ""))
            if error_code not in {"404", "NoSuchBucket", "NotFound"}:
                raise StorageError(f"Unable to access bucket '{self.bucket}'.") from exc
            try:
                self.client.create_bucket(Bucket=self.bucket)
            except Exception as create_exc:
                raise StorageError(
                    f"Unable to create bucket '{self.bucket}'."
                ) from create_exc

    def upload_bytes(
        self,
        key: str,
        data: bytes,
        *,
        content_type: str = "application/octet-stream",
        metadata: Optional[dict[str, str]] = None,
    ) -> StoredObject:
        try:
            self.client.put_object(
                Bucket=self.bucket,
                Key=key,
                Body=data,
                ContentType=content_type,
                Metadata=metadata or {},
            )
        except Exception as exc:
            raise StorageError(f"Unable to upload object '{key}'.") from exc
        return StoredObject(bucket=self.bucket, key=key, url=self.public_url(key))

    def upload_fileobj(
        self,
        key: str,
        fileobj: BinaryIO,
        *,
        content_type: str = "application/octet-stream",
        metadata: Optional[dict[str, str]] = None,
    ) -> StoredObject:
        try:
            self.client.upload_fileobj(
                fileobj,
                self.bucket,
                key,
                ExtraArgs={"ContentType": content_type, "Metadata": metadata or {}},
            )
        except Exception as exc:
            raise StorageError(f"Unable to upload file object '{key}'.") from exc
        return StoredObject(bucket=self.bucket, key=key, url=self.public_url(key))

    def download_bytes(self, key: str) -> bytes:
        try:
            response = self.client.get_object(Bucket=self.bucket, Key=key)
            return response["Body"].read()
        except Exception as exc:
            raise StorageError(f"Unable to download object '{key}'.") from exc

    def delete(self, key: str) -> None:
        try:
            self.client.delete_object(Bucket=self.bucket, Key=key)
        except Exception as exc:
            raise StorageError(f"Unable to delete object '{key}'.") from exc

    def get_presigned_url(self, key: str, *, expires_in: int = 3600) -> str:
        try:
            return self.client.generate_presigned_url(
                "get_object",
                Params={"Bucket": self.bucket, "Key": key},
                ExpiresIn=expires_in,
            )
        except Exception as exc:
            raise StorageError(f"Unable to create presigned URL for '{key}'.") from exc

    def public_url(self, key: str) -> str:
        path = quote(key, safe="/")
        return f"{self._endpoint_url.rstrip('/')}/{self.bucket}/{path}"


def get_storage_service() -> StorageService:
    return StorageService()
