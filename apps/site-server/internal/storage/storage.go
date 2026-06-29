// Package storage abstracts the object store the hosted sites are served from.
// The serving code depends on the Store interface rather than the concrete GCS
// client, which decouples the HTTP layer from Google Cloud specifics and makes
// the handlers unit-testable with an in-memory fake.
package storage

import (
	"context"
	"errors"
	"io"

	gcs "cloud.google.com/go/storage"
)

// ErrNotExist is returned by a Store when the requested object is absent. It is
// the storage-agnostic equivalent of storage.ErrObjectNotExist.
var ErrNotExist = errors.New("storage: object does not exist")

// ObjectInfo carries the object metadata the HTTP layer needs to build response
// headers. It deliberately exposes only what serving requires.
type ObjectInfo struct {
	ContentType  string
	Size         int64
	ETag         string
	CacheControl string
}

// Store is the read-only object store the site-server serves from.
type Store interface {
	// Attrs returns metadata for name, or ErrNotExist if it is absent.
	Attrs(ctx context.Context, name string) (*ObjectInfo, error)
	// Open returns a reader plus metadata for name, or ErrNotExist if absent.
	// The caller must Close the returned reader.
	Open(ctx context.Context, name string) (io.ReadCloser, *ObjectInfo, error)
}

// GCSStore is a Store backed by a Google Cloud Storage bucket. It owns the
// underlying client and must be closed when no longer needed.
type GCSStore struct {
	client *gcs.Client
	bucket *gcs.BucketHandle
}

// NewGCSStore opens a GCS client using ambient credentials (Workload Identity
// in-cluster) and targets the given bucket.
func NewGCSStore(ctx context.Context, bucketName string) (*GCSStore, error) {
	client, err := gcs.NewClient(ctx)
	if err != nil {
		return nil, err
	}
	return &GCSStore{client: client, bucket: client.Bucket(bucketName)}, nil
}

// Close releases the underlying GCS client.
func (s *GCSStore) Close() error { return s.client.Close() }

func (s *GCSStore) Attrs(ctx context.Context, name string) (*ObjectInfo, error) {
	attrs, err := s.bucket.Object(name).Attrs(ctx)
	if err != nil {
		return nil, translateErr(err)
	}
	return toInfo(attrs), nil
}

func (s *GCSStore) Open(ctx context.Context, name string) (io.ReadCloser, *ObjectInfo, error) {
	o := s.bucket.Object(name)
	reader, err := o.NewReader(ctx)
	if err != nil {
		return nil, nil, translateErr(err)
	}
	return reader, &ObjectInfo{
		ContentType: reader.Attrs.ContentType,
		Size:        reader.Attrs.Size,
		// NewReader's attrs omit ETag/Cache-Control; callers that need those
		// fetch Attrs first. Content-Type/Size are enough to stream the body.
	}, nil
}

func toInfo(a *gcs.ObjectAttrs) *ObjectInfo {
	return &ObjectInfo{
		ContentType:  a.ContentType,
		Size:         a.Size,
		ETag:         a.Etag,
		CacheControl: a.CacheControl,
	}
}

func translateErr(err error) error {
	if errors.Is(err, gcs.ErrObjectNotExist) {
		return ErrNotExist
	}
	return err
}
