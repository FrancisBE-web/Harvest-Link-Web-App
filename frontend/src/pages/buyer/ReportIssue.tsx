import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { buyerApi, type IssueCategory, type ReservationDetail, uploadToPresignedUrl } from '../../api';
import { QueryState } from '../../components/QueryState';
import { useToast } from '../../components/Toast';
import { Icon } from '../../components/Icon';
import { Button, ErrorBanner, PageHead, Stepper, TextAreaField } from '../../components/ui';
import { cropLabel, formatDay, issueCategoryLabel, timeLeft, unitLabel } from '../../lib/format';

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
type PhotoType = (typeof TYPES)[number];

export function ReportIssuePage() {
  const { id = '' } = useParams();
  const query = useQuery({ queryKey: ['reservation', id], queryFn: ({ signal }) => buyerApi.reservation(id, signal) });
  return (
    <div className="content-width narrow-page">
      <QueryState query={query}>
        {(r) =>
          r.canReportIssue ? (
            <>
              <PageHead
                eyebrow="DELIVERY SUPPORT"
                title="Report a problem"
                back={{ to: `/orders/${id}`, label: 'Back' }}
                text={`${r.deliveredQty ?? r.quantity} ${unitLabel(r.batch.unit, r.deliveredQty ?? r.quantity)} of ${cropLabel[r.batch.crop].toLowerCase()}, delivered ${formatDay(r.batch.deliveryDate)}.${r.issueWindowEndsAt ? ` You have ${timeLeft(r.issueWindowEndsAt)} left to report.` : ''}`}
              />
              <ReportForm order={r} />
            </>
          ) : (
            <Navigate to={`/orders/${id}`} replace />
          )
        }
      </QueryState>
    </div>
  );
}

function ReportForm({ order: r }: { order: ReservationDetail }) {
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const maxQty = Math.max(1, r.deliveredQty ?? r.quantity);
  const [category, setCategory] = useState<IssueCategory | null>(null);
  const [affectedQty, setAffectedQty] = useState(1);
  const [note, setNote] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const uploadedKey = useRef<{ file: File; key: string } | null>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (f: File | undefined) => {
    setPhotoError(null);
    if (!f) return;
    if (!TYPES.includes(f.type as PhotoType)) return setPhotoError('Use a JPG, PNG or WebP photo.');
    if (f.size > MAX_BYTES) return setPhotoError('That photo is over 5 MB. Take a smaller one or crop it.');
    setFile(f);
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (!file || !category) throw new Error('missing');
      let photoKey = uploadedKey.current?.file === file ? uploadedKey.current.key : null;
      if (!photoKey) {
        const target = await buyerApi.issuePhotoUrl(r.id, { contentType: file.type as PhotoType, size: file.size });
        setProgress(0);
        await uploadToPresignedUrl(target.upload, file, setProgress);
        uploadedKey.current = { file, key: target.photoKey };
        photoKey = target.photoKey;
      }
      return buyerApi.reportIssue(r.id, { category, affectedQty, photoKey, note: note.trim() || null });
    },
    onSuccess: (next) => {
      qc.setQueryData(['reservation', r.id], next);
      void qc.invalidateQueries({ queryKey: ['reservations'] });
      toast.success('Problem reported. Your coordinator will review it.');
      navigate(`/orders/${r.id}`, { replace: true });
    },
    onError: (err) => {
      if (err.code === 'PHOTO_NOT_UPLOADED') uploadedKey.current = null;
    },
    onSettled: () => setProgress(null),
    meta: { silent: true },
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!file) return setPhotoError('A photo is required so we can credit you fairly.');
    submit.mutate();
  };

  const unit = unitLabel(r.batch.unit, maxQty);
  return (
    <form className="stack-form" onSubmit={onSubmit} noValidate>
      <fieldset className="choice-field">
        <legend>What went wrong?</legend>
        <div className="choice-pills" role="radiogroup" aria-label="What went wrong?">
          {(Object.keys(issueCategoryLabel) as IssueCategory[]).map((c) => (
            <button key={c} type="button" role="radio" aria-checked={category === c} className={category === c ? 'selected' : ''} onClick={() => setCategory(c)}>
              {issueCategoryLabel[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <div className="quantity-row">
        <strong>{unit.charAt(0).toUpperCase() + unit.slice(1)} affected</strong>
        <Stepper value={affectedQty} onChange={setAffectedQty} max={maxQty} label="Affected quantity" />
      </div>
      {preview && <img src={preview} alt="Selected problem" className="photo-preview" />}
      <label className="upload-box">
        <Icon name="camera" size={25} />
        <strong>{file ? (preview ? 'Change photo' : file.name) : 'Take or add a photo'}</strong>
        <span>Required. Show the crates clearly. JPG, PNG or WebP, up to 5 MB.</span>
        <input ref={fileInput} type="file" accept={TYPES.join(',')} capture="environment" aria-label="Add a photo" onChange={(e) => pick(e.target.files?.[0])} />
      </label>
      {photoError && (
        <p className="form-error" role="alert">
          {photoError}
        </p>
      )}
      <TextAreaField
        label="Anything else? (optional)"
        rows={4}
        maxLength={1000}
        placeholder="e.g. Bottom layer soft in 2 crates"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        hint={`${note.length}/1000`}
      />
      {submit.error && <ErrorBanner error={submit.error} />}
      {progress !== null && <p className="privacy-note">Uploading photo… {progress}%</p>}
      <Button type="submit" loading={submit.isPending} disabled={!category}>
        Send report
      </Button>
      <small className="privacy-note">Your coordinator reviews the photo and follows up with you.</small>
    </form>
  );
}
