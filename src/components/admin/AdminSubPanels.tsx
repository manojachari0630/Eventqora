import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { Loader2, Pencil, Plus, Power, Trash2, Upload, X } from 'lucide-react';
import {
  createGalleryItem,
  createPackage,
  createService,
  deleteEnquiry,
  deleteGalleryItem,
  deletePackage,
  deleteReview,
  deleteService,
  importDefaultGallery,
  importDefaultServices,
  toggleGalleryActive,
  toggleServiceActive,
  updateEnquiryStatus,
  updateGalleryItem,
  updatePackage,
  updateReviewApproval,
  updateService,
  uploadGalleryImage,
  uploadServiceImage,
} from '../../lib/db';
import { EVENT_CATEGORIES, SHOWCASE_GALLERY, SHOWCASE_SERVICES } from '../../lib/catalog';
import { formatCurrency, formatDate, getStatusTone, getStringField, parseFeatures } from '../../lib/format';
import { STORAGE_BUCKET } from '../../lib/supabase';
import { InlineNotice } from '../Feedback';
import { SmartImage } from '../SmartImage';
import type {
  EnquiryRecord,
  EnquiryStatus,
  GalleryItem,
  PackageRecord,
  ReviewRecord,
  ServiceRecord,
} from '../../types';

/* ---------------- SERVICES MANAGER ---------------- */
export function ServicesManager({
  services,
  loadError,
  onRefresh,
}: {
  services: ServiceRecord[];
  loadError?: string | null;
  onRefresh: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    return () => {
      if (localPreviewUrl) URL.revokeObjectURL(localPreviewUrl);
    };
  }, [localPreviewUrl]);

  const clearLocalPreview = () => {
    setLocalPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setImageUrl('');
    setIsActive(true);
    setUploadError(null);
    setUploadFileName(null);
    setUploadProgress(0);
    clearLocalPreview();
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleEdit = (srv: ServiceRecord) => {
    setEditingId(srv.id);
    setName(srv.name || '');
    setDescription(srv.description || '');
    setImageUrl(srv.image_url || '');
    setIsActive(srv.is_active !== false);
    setUploadError(null);
    setUploadFileName(null);
    setUploadProgress(0);
    clearLocalPreview();
    if (fileInputRef.current) fileInputRef.current.value = '';
    setNotice(null);
  };

  const handleImageFileSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setNotice(null);

    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const allowedExts = ['jpg', 'jpeg', 'png', 'webp'];
    const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedExts.includes(ext) || (file.type && !allowedMimes.includes(file.type.toLowerCase()))) {
      setUploadError('Please select a JPG, JPEG, PNG, or WEBP image file.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setUploadError('Image size must be 10 MB or smaller.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Show immediate preview before upload completes and before saving the service
    clearLocalPreview();
    const preview = URL.createObjectURL(file);
    setLocalPreviewUrl(preview);
    setUploadFileName(file.name);
    setUploadingImage(true);
    setUploadProgress(20);

    const progressTimer = setInterval(() => {
      setUploadProgress((prev) => (prev < 85 ? prev + 12 : prev));
    }, 220);

    const res = await uploadServiceImage(file);
    clearInterval(progressTimer);
    if (fileInputRef.current) fileInputRef.current.value = '';

    if (res.error || !res.data) {
      setUploadingImage(false);
      setUploadProgress(0);
      clearLocalPreview();
      setUploadFileName(null);
      setUploadError(res.error || `Could not upload image to "${STORAGE_BUCKET}".`);
      return;
    }

    setUploadProgress(100);
    setUploadingImage(false);
    setImageUrl(res.data.publicUrl);
    clearLocalPreview();
    setNotice({
      type: 'success',
      text: editingId
        ? 'New image uploaded. Click Save Changes to update this service.'
        : 'Image uploaded. Click Add Service to save this service.',
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (uploadingImage) {
      setNotice({ type: 'error', text: 'Please wait for the image upload to finish before saving.' });
      return;
    }
    if (!name.trim()) {
      setNotice({ type: 'error', text: 'Service name is required.' });
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      is_active: isActive,
    };

    const res = editingId
      ? await updateService(editingId, payload)
      : await createService(payload);
    setSaving(false);

    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: editingId ? 'Service updated.' : 'Service added to catalog.',
    });
    resetForm();
    onRefresh();
  };

  const handleToggleActive = async (srv: ServiceRecord) => {
    setNotice(null);
    const next = srv.is_active === false;
    const res = await toggleServiceActive(srv.id, next);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: next ? 'Service activated.' : 'Service deactivated.',
    });
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    const res = await deleteService(id);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({ type: 'success', text: 'Service removed.' });
    onRefresh();
  };

  const handleImportDefaults = async () => {
    setNotice(null);
    setImporting(true);
    const res = await importDefaultServices(
      SHOWCASE_SERVICES.map((srv) => ({
        name: srv.name,
        description: srv.description,
        image_url: srv.image_url,
        is_active: true,
      }))
    );
    setImporting(false);
    if (res.error || !res.data) {
      setNotice({
        type: 'error',
        text: `Could not import default services: ${res.error || 'Unknown error.'}`,
      });
      return;
    }
    const { inserted, skipped } = res.data;
    if (inserted === 0) {
      setNotice({
        type: 'success',
        text: 'All default services already exist in the database. No duplicates were created.',
      });
    } else if (skipped > 0) {
      setNotice({
        type: 'success',
        text: `Imported ${inserted} new default service(s) and skipped ${skipped} existing record(s).`,
      });
    } else {
      setNotice({
        type: 'success',
        text: `Imported ${inserted} default services into your services table.`,
      });
    }
    onRefresh();
  };

  const hasMissingDefaults = SHOWCASE_SERVICES.some(
    (def) =>
      !services.some((existing) => (existing.name || '').trim().toLowerCase() === def.name.trim().toLowerCase())
  );

  const previewSrc = localPreviewUrl || imageUrl.trim();

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="bg-white border border-sand p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-ink">
            {editingId ? 'Edit Service' : 'Add Service'}
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-mono text-ink-muted">Bucket: {STORAGE_BUCKET}</span>
            {!loadError && hasMissingDefaults && services.length > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImportDefaults()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-sand text-ink hover:border-ink disabled:opacity-60 transition-colors cursor-pointer"
              >
                {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{importing ? 'Importing…' : 'Import Missing Default Services'}</span>
              </button>
            )}
          </div>
        </div>
        {notice && <InlineNotice type={notice.type} message={notice.text} />}
        {uploadError && <InlineNotice type="error" title="Image upload failed" message={uploadError} />}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5">
            <input
              type="text"
              required
              placeholder="Service name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
            />
          </div>
          <div className="lg:col-span-7 flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              placeholder="Image URL (optional)"
              value={imageUrl}
              onChange={(e) => {
                setImageUrl(e.target.value);
                setUploadError(null);
                setUploadProgress(0);
                setUploadFileName(null);
                clearLocalPreview();
              }}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
            />
            <label
              className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium border border-charcoal text-charcoal hover:bg-charcoal hover:text-ivory transition-colors whitespace-nowrap shrink-0 ${
                uploadingImage ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
              }`}
            >
              {uploadingImage ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>{uploadingImage ? 'Uploading…' : editingId && imageUrl ? 'Replace Image' : 'Upload Image'}</span>
              <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                disabled={uploadingImage}
                onChange={(e) => void handleImageFileSelect(e)}
                className="sr-only"
              />
            </label>
          </div>
        </div>

        {(uploadingImage || (uploadProgress === 100 && uploadFileName)) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-ink-muted">
              <span className="truncate">
                {uploadingImage
                  ? `Uploading ${uploadFileName || 'image'} to ${STORAGE_BUCKET}…`
                  : `Uploaded ${uploadFileName} (${STORAGE_BUCKET})`}
              </span>
              <span className="font-mono tabular-nums ml-3">{uploadProgress}%</span>
            </div>
            <div className="h-1.5 w-full bg-linen overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${
                  uploadProgress === 100 ? 'bg-[#1F6A45]' : 'bg-gold'
                }`}
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        {previewSrc && (
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-3 bg-cream/60 border border-sand">
            <div className="w-36 h-24 bg-linen overflow-hidden shrink-0 border border-sand">
              {localPreviewUrl ? (
                <img
                  src={localPreviewUrl}
                  alt={name || 'Service image preview'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <SmartImage
                  src={previewSrc}
                  alt={name || 'Service image preview'}
                  fallbackLabel={name || 'Service'}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <p className="text-xs font-medium text-ink">
                {localPreviewUrl
                  ? 'Preview (uploading to Supabase Storage…)'
                  : editingId
                  ? 'Service image preview (save to apply changes)'
                  : 'Image preview ready to save'}
              </p>
              <p className="text-xs text-ink-muted truncate">
                {uploadFileName || imageUrl}
              </p>
              <p className="text-[11px] text-ink-muted">
                Accepted formats: JPG, JPEG, PNG, WEBP (max 10 MB)
              </p>
            </div>
            {!uploadingImage && (
              <button
                type="button"
                onClick={() => {
                  setImageUrl('');
                  setUploadFileName(null);
                  setUploadProgress(0);
                  setUploadError(null);
                  clearLocalPreview();
                  if (fileInputRef.current) fileInputRef.current.value = '';
                }}
                aria-label="Remove service image"
                className="inline-flex items-center gap-1 self-start sm:self-center px-3 py-1.5 text-xs text-[#9B2C2C] border border-[#E7C2BE] hover:bg-[#FDF4F3] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            )}
          </div>
        )}

        <textarea
          rows={3}
          placeholder="Service description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none resize-y"
        />
        <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="accent-gold"
          />
          <span>Active (visible on customer Services page)</span>
        </label>
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || uploadingImage}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{editingId ? 'Save Changes' : 'Add Service'}</span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 text-sm border border-sand text-ink-muted hover:text-ink cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-sand overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[600px]">
          <thead className="bg-linen border-b border-sand">
            <tr>
              <th className="px-5 py-3 font-semibold">Service</th>
              <th className="px-5 py-3 font-semibold">Visibility</th>
              <th className="px-5 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {services.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-5 py-10 text-center text-ink-muted space-y-3">
                  {loadError ? (
                    <p>Unable to load services from the database. Click Retry Sync above to try again.</p>
                  ) : (
                    <>
                      <p>No services found in the database yet.</p>
                      <button
                        type="button"
                        disabled={importing}
                        onClick={() => void handleImportDefaults()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>
                          {importing ? 'Importing Services…' : 'Import Default Services'}
                        </span>
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ) : (
              services.map((srv) => {
                const active = srv.is_active !== false;
                return (
                  <tr key={srv.id} className="hover:bg-cream/50">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3.5">
                        <div className="w-14 h-10 bg-linen border border-sand overflow-hidden shrink-0">
                          {srv.image_url ? (
                            <SmartImage
                              src={srv.image_url}
                              alt={srv.name}
                              fallbackLabel={srv.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[10px] text-ink-muted">
                              —
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-ink">{srv.name}</p>
                          {srv.description && (
                            <p className="text-xs text-ink-muted line-clamp-1 mt-0.5">
                              {srv.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className={`px-5 py-3.5 font-medium ${active ? 'text-[#1F6A45]' : 'text-ink-muted'}`}>
                      {active ? 'Active' : 'Inactive'}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(srv)}
                        title={active ? 'Deactivate service' : 'Activate service'}
                        aria-label={active ? 'Deactivate service' : 'Activate service'}
                        className="text-ink-muted hover:text-gold-deep cursor-pointer"
                      >
                        <Power className="w-4 h-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleEdit(srv)}
                        className="text-ink-muted hover:text-ink cursor-pointer"
                        aria-label="Edit service"
                      >
                        <Pencil className="w-4 h-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(srv.id)}
                        className="text-[#9B2C2C] hover:opacity-75 cursor-pointer"
                        aria-label="Delete service"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- PACKAGES MANAGER ---------------- */
export function PackagesManager({
  packages,
  onRefresh,
}: {
  packages: PackageRecord[];
  onRefresh: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setPrice('');
    setDescription('');
    setFeaturesText('');
    setIsActive(true);
  };

  const handleEdit = (pkg: PackageRecord) => {
    setEditingId(pkg.id);
    setName(pkg.name || '');
    setPrice(String(pkg.price ?? ''));
    setDescription(pkg.description || '');
    setFeaturesText(parseFeatures(pkg.features).join('\n'));
    setIsActive(pkg.is_active !== false);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!name.trim()) {
      setNotice({ type: 'error', text: 'Package name is required.' });
      return;
    }
    const numericPrice = price.trim() ? Number(price) : 0;
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setNotice({ type: 'error', text: 'Please enter a valid price.' });
      return;
    }
    setSaving(true);
    const payload = {
      name: name.trim(),
      price: numericPrice,
      description: description.trim() || null,
      features: featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      is_active: isActive,
    };
    const res = editingId
      ? await updatePackage(editingId, payload)
      : await createPackage(payload);
    setSaving(false);

    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: editingId ? 'Package updated.' : 'Package created.',
    });
    resetForm();
    onRefresh();
  };

  const handleToggleActive = async (pkg: PackageRecord) => {
    setNotice(null);
    const next = pkg.is_active === false;
    const res = await updatePackage(pkg.id, { is_active: next });
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: `${pkg.name} marked ${next ? 'active' : 'inactive'}.`,
    });
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    const res = await deletePackage(id);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({ type: 'success', text: 'Package deleted.' });
    onRefresh();
  };

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="bg-white border border-sand p-6 space-y-4">
        <h3 className="font-display text-2xl text-ink">
          {editingId ? 'Edit Package' : 'Add Package'}
        </h3>
        {notice && <InlineNotice type={notice.type} message={notice.text} />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Name (e.g. Standard) *"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
          />
          <input
            type="number"
            min={0}
            step="any"
            placeholder="Price (INR)"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none tabular-nums"
          />
        </div>
        <textarea
          rows={2}
          placeholder="Short description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
        />
        <textarea
          rows={4}
          placeholder="Package features (one per line)"
          value={featuresText}
          onChange={(e) => setFeaturesText(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
        />
        <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="accent-gold"
          />
          <span>Active (visible on website and booking form)</span>
        </label>
        <div className="flex items-center gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>{editingId ? 'Save Package' : 'Add Package'}</span>
          </button>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="px-4 py-2.5 text-sm border border-sand text-ink-muted hover:text-ink cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="bg-white border border-sand overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[640px]">
          <thead className="bg-linen border-b border-sand">
            <tr>
              <th className="px-5 py-3 font-semibold">Package</th>
              <th className="px-5 py-3 font-semibold text-right">Price</th>
              <th className="px-5 py-3 font-semibold">Features</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {packages.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-ink-muted">
                  No packages found in the database yet.
                </td>
              </tr>
            ) : (
              packages.map((pkg) => {
                const active = pkg.is_active !== false;
                return (
                  <tr key={pkg.id} className="hover:bg-cream/50">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">{pkg.name}</p>
                      {pkg.description && (
                        <p className="text-xs text-ink-muted line-clamp-1">{pkg.description}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right text-ink tabular-nums">
                      {formatCurrency(pkg.price)}
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted tabular-nums">
                      {parseFeatures(pkg.features).length} items
                    </td>
                    <td className="px-5 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(pkg)}
                        className={`text-xs font-medium hover:underline cursor-pointer ${
                          active ? 'text-[#1F6A45]' : 'text-[#9B2C2C]'
                        }`}
                      >
                        {active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                      <button
                        type="button"
                        onClick={() => handleEdit(pkg)}
                        className="text-ink-muted hover:text-ink cursor-pointer"
                        aria-label="Edit package"
                      >
                        <Pencil className="w-4 h-4 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(pkg.id)}
                        className="text-[#9B2C2C] hover:opacity-75 cursor-pointer"
                        aria-label="Delete package"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- GALLERY MANAGER (eventora-gallery) ---------------- */
export function GalleryManager({
  items,
  loadError,
  onRefresh,
}: {
  items: GalleryItem[];
  loadError?: string | null;
  onRefresh: () => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('Weddings');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [file, setFile] = useState<File | null>(null);
  const [filterCat, setFilterCat] = useState('All');
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCategory('Weddings');
    setDescription('');
    setImageUrl('');
    setIsActive(true);
    setFile(null);
  };

  const handleEdit = (item: GalleryItem) => {
    setEditingId(item.id);
    setTitle(item.title || '');
    setCategory(item.category || 'Weddings');
    setDescription(item.description || '');
    setImageUrl(item.image_url || '');
    setIsActive(item.is_active !== false);
    setFile(null);
    setNotice(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    if (!title.trim()) {
      setNotice({ type: 'error', text: 'Title is required.' });
      return;
    }

    setSaving(true);
    let finalUrl = imageUrl.trim();

    if (file) {
      const upload = await uploadGalleryImage(file, category.toLowerCase().replace(/\s+/g, '-') || 'events');
      if (upload.error || !upload.data) {
        setSaving(false);
        setNotice({ type: 'error', text: upload.error || 'Upload failed.' });
        return;
      }
      finalUrl = upload.data.publicUrl;
    }

    if (!finalUrl) {
      setSaving(false);
      setNotice({
        type: 'error',
        text: `Select an image file to upload to "${STORAGE_BUCKET}" or paste an image URL.`,
      });
      return;
    }

    const payload = {
      title: title.trim(),
      category: category.trim() || null,
      image_url: finalUrl,
      description: description.trim() || null,
      is_active: isActive,
    };

    const res = editingId
      ? await updateGalleryItem(editingId, payload)
      : await createGalleryItem(payload);
    setSaving(false);

    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: editingId ? 'Gallery entry updated.' : 'Image uploaded and published.',
    });
    resetForm();
    onRefresh();
  };

  const handleToggleActive = async (item: GalleryItem) => {
    setNotice(null);
    const next = item.is_active === false;
    const res = await toggleGalleryActive(item.id, next);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({
      type: 'success',
      text: next ? 'Gallery item activated.' : 'Gallery item deactivated.',
    });
    onRefresh();
  };

  const handleDelete = async (item: GalleryItem) => {
    setNotice(null);
    const res = await deleteGalleryItem(item.id);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({ type: 'success', text: 'Gallery image deleted.' });
    onRefresh();
  };

  const handleImportDefaults = async () => {
    setNotice(null);
    setImporting(true);
    const defaults = SHOWCASE_GALLERY.map((item) => ({
      title: item.title.trim(),
      category: item.category?.trim() || null,
      image_url: item.image_url.trim(),
      description: item.description?.trim() || null,
      is_active: true,
    })).filter((item) => item.title && item.image_url);
    const res = await importDefaultGallery(defaults);
    setImporting(false);
    if (res.error || !res.data) {
      setNotice({
        type: 'error',
        text: `Could not import default gallery items: ${res.error || 'Unknown error.'}`,
      });
      return;
    }
    const { inserted, skipped } = res.data;
    if (inserted === 0) {
      setNotice({
        type: 'success',
        text: 'All default gallery items already exist in the database. No duplicates were created.',
      });
    } else if (skipped > 0) {
      setNotice({
        type: 'success',
        text: `Imported ${inserted} new default gallery item(s) and skipped ${skipped} existing record(s).`,
      });
    } else {
      setNotice({
        type: 'success',
        text: `Imported ${inserted} default gallery items into your gallery table.`,
      });
    }
    onRefresh();
  };

  const hasMissingDefaults = SHOWCASE_GALLERY.some((def) => {
    const defUrl = def.image_url.trim().toLowerCase();
    const defTitle = def.title.trim().toLowerCase();
    if (!defUrl || !defTitle) return false;
    return !items.some((existing) => {
      const existingUrl = (existing.image_url || '').trim().toLowerCase();
      const existingTitle = (existing.title || '').trim().toLowerCase();
      return (existingUrl && existingUrl === defUrl) || (existingTitle && existingTitle === defTitle);
    });
  });

  const displayed = items.filter(
    (item) =>
      filterCat === 'All' ||
      (item.category || '').toLowerCase() === filterCat.toLowerCase()
  );

  return (
    <div className="space-y-8">
      <form onSubmit={handleSubmit} className="bg-white border border-sand p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-display text-2xl text-ink">
            {editingId ? 'Edit Gallery Image' : 'Upload Gallery Image'}
          </h3>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-mono text-ink-muted">Bucket: {STORAGE_BUCKET}</span>
            {!loadError && hasMissingDefaults && items.length > 0 && (
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImportDefaults()}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-sand text-ink hover:border-ink disabled:opacity-60 transition-colors cursor-pointer"
              >
                {importing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{importing ? 'Importing…' : 'Import Missing Default Gallery Items'}</span>
              </button>
            )}
          </div>
        </div>
        {notice && <InlineNotice type={notice.type} message={notice.text} />}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <input
            type="text"
            placeholder="Title *"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
          />
          <input
            type="text"
            list="eq-gallery-categories"
            placeholder="Category (optional)"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
          />
          <datalist id="eq-gallery-categories">
            {EVENT_CATEGORIES.filter((c) => c !== 'All').map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </div>
        <input
          type="text"
          placeholder="Short description / caption (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <label className="flex items-center gap-3 px-4 py-2.5 text-sm border border-dashed border-gold/60 bg-cream/50 text-ink cursor-pointer hover:bg-linen transition-colors">
            <Upload className="w-4 h-4 text-gold-deep shrink-0" />
            <span className="truncate">{file ? file.name : `Upload file to ${STORAGE_BUCKET}`}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
          <input
            type="text"
            placeholder="Or paste image URL / path"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            className="px-3.5 py-2.5 text-sm border border-sand bg-cream/50 focus:border-gold focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <label className="inline-flex items-center gap-2 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="accent-charcoal"
            />
            <span>Active (visible on customer Gallery and Home pages)</span>
          </label>
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              <span>{editingId ? 'Save Changes' : 'Upload & Publish'}</span>
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 text-sm border border-sand text-ink-muted hover:text-ink cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Category filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {EVENT_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
              filterCat === cat
                ? 'bg-charcoal text-champagne'
                : 'text-ink-muted hover:text-ink hover:bg-linen'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {displayed.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-3 bg-white border border-sand py-12 px-6 text-center space-y-4">
            {loadError ? (
              <div className="space-y-2 max-w-lg mx-auto">
                <p className="text-sm font-medium text-[#9B2C2C]">
                  Could not load gallery items from the database.
                </p>
                <p className="text-xs text-ink-muted">{loadError}</p>
                <button
                  type="button"
                  onClick={onRefresh}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-sand text-ink hover:border-ink transition-colors cursor-pointer"
                >
                  Retry Sync
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="space-y-3 max-w-md mx-auto">
                <p className="text-sm text-ink-muted">
                  No gallery items found in the database yet.
                </p>
                <button
                  type="button"
                  disabled={importing}
                  onClick={() => void handleImportDefaults()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-charcoal text-ivory hover:bg-gold-deep disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{importing ? 'Importing…' : 'Import Default Gallery Items'}</span>
                </button>
              </div>
            ) : (
              <p className="text-sm text-ink-muted">
                No gallery items found in this category.
              </p>
            )}
          </div>
        ) : (
          displayed.map((item) => {
            const active = item.is_active !== false;
            return (
              <div key={item.id} className="bg-white border border-sand overflow-hidden flex flex-col">
                <div className="aspect-[4/3] bg-linen overflow-hidden relative">
                  <SmartImage
                    src={item.image_url || ''}
                    alt={item.title || 'Gallery image'}
                    className={`w-full h-full object-cover transition-opacity ${active ? '' : 'opacity-55'}`}
                  />
                  {!active && (
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 text-[11px] font-medium bg-charcoal/90 text-ivory">
                      Inactive
                    </span>
                  )}
                </div>
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-gold-deep truncate">
                        {item.category || 'Event'}
                      </p>
                      <span
                        className={`text-[11px] font-medium ${
                          active ? 'text-emerald-700' : 'text-ink-muted'
                        }`}
                      >
                        · {active ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="font-display text-xl text-ink truncate">
                      {item.title || 'Untitled'}
                    </p>
                    {item.description && (
                      <p className="mt-1 text-xs text-ink-muted line-clamp-2">
                        {item.description}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleActive(item)}
                      className={
                        active
                          ? 'text-emerald-700 hover:opacity-75 cursor-pointer'
                          : 'text-ink-muted hover:text-ink cursor-pointer'
                      }
                      title={active ? 'Deactivate gallery item' : 'Activate gallery item'}
                      aria-label={active ? 'Deactivate gallery item' : 'Activate gallery item'}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleEdit(item)}
                      className="text-ink-muted hover:text-ink cursor-pointer"
                      aria-label="Edit gallery item"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item)}
                      className="text-[#9B2C2C] hover:opacity-75 cursor-pointer"
                      aria-label="Delete gallery item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ---------------- ENQUIRIES ---------------- */
const ENQUIRY_STATUS_OPTIONS: { value: EnquiryStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'In Progress' },
  { value: 'closed', label: 'Resolved' },
];

const ENQUIRY_STATUS_LABELS: Record<EnquiryStatus, string> = {
  new: 'New',
  contacted: 'In Progress',
  closed: 'Resolved',
};

function normalizeEnquiryStatus(status: string | null | undefined): EnquiryStatus {
  const value = (status || 'new').trim().toLowerCase();
  if (value === 'contacted') return 'contacted';
  if (value === 'closed') return 'closed';
  return 'new';
}

export function EnquiriesManager({
  enquiries,
  onRefresh,
  onEnquiryUpdated,
}: {
  enquiries: EnquiryRecord[];
  onRefresh: () => void;
  onEnquiryUpdated?: (updated: EnquiryRecord) => void;
}) {
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const handleStatus = async (id: string, status: EnquiryStatus) => {
    setNotice(null);
    setUpdatingId(id);
    const res = await updateEnquiryStatus(id, status);
    setUpdatingId(null);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    if (res.data && onEnquiryUpdated) {
      onEnquiryUpdated(res.data);
    } else if (onEnquiryUpdated) {
      const existing = enquiries.find((item) => item.id === id);
      if (existing) onEnquiryUpdated({ ...existing, status });
    } else {
      onRefresh();
    }
    setNotice({
      type: 'success',
      text: `Enquiry status updated to ${ENQUIRY_STATUS_LABELS[status]}.`,
    });
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    const res = await deleteEnquiry(id);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({ type: 'success', text: 'Enquiry deleted.' });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {notice && <InlineNotice type={notice.type} message={notice.text} />}
      <div className="bg-white border border-sand overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[740px]">
          <thead className="bg-linen border-b border-sand">
            <tr>
              <th className="px-5 py-3 font-semibold">Sender</th>
              <th className="px-5 py-3 font-semibold">Subject & Message</th>
              <th className="px-5 py-3 font-semibold">Date</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold text-right">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {enquiries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-ink-muted">
                  No enquiries received yet.
                </td>
              </tr>
            ) : (
              enquiries.map((enq) => {
                const statusValue = normalizeEnquiryStatus(enq.status);
                const statusLabel = ENQUIRY_STATUS_LABELS[statusValue];
                return (
                  <tr key={enq.id} className="hover:bg-cream/50 align-top">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-ink">
                        {getStringField(enq, ['name', 'full_name'], 'Visitor')}
                      </p>
                      <p className="text-xs text-ink-muted">{getStringField(enq, ['email'])}</p>
                      <p className="text-xs text-ink-muted tabular-nums">
                        {getStringField(enq, ['phone'])}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 max-w-md">
                      <p className="font-medium text-ink">
                        {getStringField(enq, ['subject', 'event_type'], 'Enquiry')}
                      </p>
                      <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                        {getStringField(enq, ['message'])}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-ink-muted tabular-nums whitespace-nowrap">
                      {formatDate(enq.created_at)}
                    </td>
                    <td className={`px-5 py-3.5 font-medium ${getStatusTone(statusValue)}`}>
                      {statusLabel}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <select
                        aria-label="Update enquiry status"
                        disabled={updatingId === enq.id}
                        value={statusValue}
                        onChange={(e) => void handleStatus(enq.id, e.target.value as EnquiryStatus)}
                        className="px-2.5 py-1.5 text-xs bg-cream border border-sand focus:border-gold focus:outline-none text-ink disabled:opacity-60 cursor-pointer"
                      >
                        {ENQUIRY_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void handleDelete(enq.id)}
                        className="text-[#9B2C2C] hover:opacity-75 p-1 cursor-pointer"
                        aria-label="Delete enquiry"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- REVIEWS ---------------- */
export function ReviewsManager({
  reviews,
  loadError,
  onRefresh,
  onReviewUpdated,
}: {
  reviews: ReviewRecord[];
  loadError?: string | null;
  onRefresh: () => void;
  onReviewUpdated?: (updated: ReviewRecord) => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const setApproval = async (rev: ReviewRecord, approved: boolean) => {
    setNotice(null);
    setBusyId(rev.id);
    const res = await updateReviewApproval(rev.id, approved);
    setBusyId(null);
    if (res.error || !res.data) {
      setNotice({ type: 'error', text: res.error || 'Could not update review status.' });
      return;
    }
    setNotice({
      type: 'success',
      text: approved ? 'Review approved and published.' : 'Review rejected / hidden.',
    });
    if (onReviewUpdated) {
      onReviewUpdated(res.data);
    } else {
      onRefresh();
    }
  };

  const handleDelete = async (id: string) => {
    setNotice(null);
    setBusyId(id);
    const res = await deleteReview(id);
    setBusyId(null);
    if (res.error) {
      setNotice({ type: 'error', text: res.error });
      return;
    }
    setNotice({ type: 'success', text: 'Review deleted.' });
    onRefresh();
  };

  return (
    <div className="space-y-4">
      {notice && <InlineNotice type={notice.type} message={notice.text} />}
      {loadError && (
        <div className="space-y-2">
          <InlineNotice
            type="error"
            title="Unable to load reviews"
            message={loadError}
          />
          <button
            type="button"
            onClick={onRefresh}
            className="px-4 py-2 text-xs font-medium border border-sand text-ink hover:border-ink transition-colors cursor-pointer"
          >
            Retry Sync
          </button>
        </div>
      )}
      <div className="bg-white border border-sand overflow-x-auto">
        <table className="w-full text-sm text-left min-w-[700px]">
          <thead className="bg-linen border-b border-sand">
            <tr>
              <th className="px-5 py-3 font-semibold">Client</th>
              <th className="px-5 py-3 font-semibold">Review</th>
              <th className="px-5 py-3 font-semibold text-right">Rating</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand">
            {reviews.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-ink-muted">
                  No customer reviews submitted yet.
                </td>
              </tr>
            ) : (
              reviews.map((rev) => (
                <tr key={rev.id} className="hover:bg-cream/50 align-top">
                  <td className="px-5 py-3.5">
                    <p className="font-medium text-ink">
                      {rev.customer_name || 'Client'}
                    </p>
                    {rev.created_at && (
                      <p className="text-xs text-ink-muted tabular-nums">
                        {formatDate(rev.created_at)}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3.5 text-ink-muted max-w-md leading-relaxed">
                    {rev.comment || ''}
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums text-ink">
                    {rev.rating ?? 5} / 5
                  </td>
                  <td
                    className={`px-5 py-3.5 font-medium ${
                      rev.is_approved ? 'text-[#1F6A45]' : 'text-gold-deep'
                    }`}
                  >
                    {rev.is_approved ? 'Approved' : 'Pending / Rejected'}
                  </td>
                  <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-3">
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void setApproval(rev, true)}
                      className="text-xs font-medium text-[#1F6A45] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void setApproval(rev, false)}
                      className="text-xs font-medium text-[#9B2C2C] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleDelete(rev.id)}
                      className="text-ink-muted hover:text-[#9B2C2C] disabled:opacity-50 cursor-pointer"
                      aria-label="Delete review"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
