import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { useNavigate } from 'react-router';
import { type Crop, supplierApi, type Unit } from '../../api';
import { useUser } from '../../auth/AuthProvider';
import { useToast } from '../../components/Toast';
import { CrateGrid, ProduceImage, produceKind } from '../../components/Harvest';
import { Banner, Button, ErrorBanner, PageHead, SelectField, Spinner, TextField } from '../../components/ui';
import { addDays, formatDateTime, formatKobo, nairaToKobo, todayLagos, unitLabel } from '../../lib/format';
import { useDebounced } from '../../lib/useDebounced';
import { useFormErrors } from '../../lib/useFormErrors';
import { useZones } from '../../lib/useZones';

const FIELDS = ['crop', 'variety', 'unit', 'unitPriceKobo', 'targetQty', 'harvestDate', 'deliveryDate', 'zoneId'] as const;

export function PostProducePage() {
  const user = useUser();
  const zones = useZones();
  const qc = useQueryClient();
  const toast = useToast();
  const navigate = useNavigate();
  const today = todayLagos();
  const [form, setForm] = useState({
    crop: 'TOMATO' as Crop,
    variety: '',
    unit: 'CRATE' as Unit,
    price: '',
    targetQty: '',
    harvestDate: '',
    deliveryDate: addDays(today, 2),
    zoneId: user.zone?.id ?? '',
  });
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const { fieldErrors, formError, setFromError, setFieldErrors, clear } = useFormErrors(FIELDS, { price: 'unitPriceKobo' });

  const target = Number(form.targetQty);
  const termsInput = useDebounced({ deliveryDate: form.deliveryDate, targetQty: target, harvestDate: form.harvestDate || undefined });
  const termsReady = Number.isInteger(termsInput.targetQty) && termsInput.targetQty > 0 && !!termsInput.deliveryDate;
  const terms = useQuery({
    queryKey: ['batch-terms', termsInput],
    queryFn: ({ signal }) => supplierApi.terms(termsInput, signal),
    enabled: termsReady,
    retry: false,
    meta: { silent: true },
  });

  const create = useMutation({
    mutationFn: supplierApi.create,
    onSuccess: (batch) => {
      void qc.invalidateQueries({ queryKey: ['supplier-batches'] });
      qc.setQueryData(['supplier-batch', batch.id], batch);
      toast.success('Batch published. Buyers can reserve now.');
      navigate(`/supplier/batches/${batch.id}`, { replace: true });
    },
    onError: setFromError,
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    clear();
    const price = Number(form.price);
    const local: Partial<Record<(typeof FIELDS)[number], string>> = {};
    if (!Number.isFinite(price) || price <= 0) local.unitPriceKobo = 'Enter a price in naira.';
    if (!Number.isInteger(target) || target <= 0) local.targetQty = 'Enter a whole number.';
    if (!form.deliveryDate) local.deliveryDate = 'Choose a delivery date.';
    if (form.harvestDate && form.deliveryDate && form.harvestDate > form.deliveryDate) local.harvestDate = 'Harvest must be on or before delivery.';
    if (!form.zoneId) local.zoneId = 'Choose a zone.';
    if (Object.keys(local).length) return setFieldErrors(local);
    create.mutate({
      crop: form.crop,
      variety: form.variety.trim() || null,
      unit: form.unit,
      unitPriceKobo: nairaToKobo(price),
      targetQty: target,
      harvestDate: form.harvestDate || null,
      deliveryDate: form.deliveryDate,
      zoneId: form.zoneId,
    });
  };

  const priceKobo = nairaToKobo(Number(form.price) || 0);
  const zoneName = zones.data?.find((z) => z.id === form.zoneId)?.name;

  return (
    <div className="content-width narrow-page">
      <PageHead eyebrow="SUPPLIER WORKSPACE" title="Post produce" text="Open a shared batch when your load is ready." back={{ to: '/supplier', label: 'Back' }} />
      <form className="stack-form" onSubmit={onSubmit} noValidate>
        {formError && <ErrorBanner error={formError} />}
        <section className="info-card">
          <div className="field">
            <span className="field-label" id="crop-label">
              Crop
            </span>
            <div className="crop-picker" role="group" aria-labelledby="crop-label">
              {(['TOMATO', 'PEPPER'] as Crop[]).map((c) => (
                <button key={c} type="button" className={form.crop === c ? 'selected' : ''} aria-pressed={form.crop === c} onClick={() => setForm((f) => ({ ...f, crop: c }))}>
                  <ProduceImage kind={produceKind(c, c === 'TOMATO' ? form.variety : form.variety || 'tatashe')} />
                  {c === 'TOMATO' ? 'Tomatoes' : 'Peppers'}
                </button>
              ))}
            </div>
          </div>
          <TextField label="Variety (optional)" placeholder="e.g. Roma, Scotch bonnet" maxLength={60} value={form.variety} onChange={set('variety')} error={fieldErrors.variety} />
        </section>
        <section className="info-card">
          <h2>Load and price</h2>
          <SelectField label="Unit" value={form.unit} onChange={set('unit')} error={fieldErrors.unit}>
            <option value="CRATE">Crates</option>
            <option value="BAG">Bags</option>
          </SelectField>
          <div className="form-grid">
            <TextField label={`Full load (${unitLabel(form.unit)})`} inputMode="numeric" value={form.targetQty} onChange={set('targetQty')} error={fieldErrors.targetQty} />
            <TextField label={`Price per ${unitLabel(form.unit, 1)} (₦)`} inputMode="decimal" value={form.price} onChange={set('price')} error={fieldErrors.unitPriceKobo} />
          </div>
        </section>
        <section className="info-card">
          <h2>When and where</h2>
          <div className="form-grid">
            <TextField label="Harvest (optional)" type="date" max={form.deliveryDate || undefined} value={form.harvestDate} onChange={set('harvestDate')} error={fieldErrors.harvestDate} />
            <TextField label="Delivery" type="date" min={addDays(today, 1)} value={form.deliveryDate} onChange={set('deliveryDate')} error={fieldErrors.deliveryDate} />
          </div>
          <SelectField label="Delivery location" value={form.zoneId} onChange={set('zoneId')} error={fieldErrors.zoneId} disabled={zones.isPending}>
            <option value="">Choose a zone</option>
            {zones.data?.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </SelectField>
        </section>
        <section className="batch-preview">
          <strong>
            Opens a {target > 0 ? `${target}-${unitLabel(form.unit, 1)}` : ''} {zoneName ?? ''} batch
            {priceKobo && target > 0 ? ` · ${formatKobo(priceKobo * target)} full load` : ''}
          </strong>
          <CrateGrid total={target > 0 ? target : 40} filled={0} />
          {!termsReady ? (
            <p className="privacy-note">Enter a load size and delivery date to see the terms.</p>
          ) : terms.isFetching && !terms.data ? (
            <Spinner />
          ) : terms.isError ? (
            <Banner tone="warn">{terms.error.message}</Banner>
          ) : terms.data ? (
            <p className="privacy-note">
              Reservations close {formatDateTime(terms.data.closesAt)}. Ships at {terms.data.shipsAtQty} {unitLabel(form.unit, terms.data.shipsAtQty)} ({terms.data.minPercent}%). If it doesn’t reach that, it’s released and nobody pays.
            </p>
          ) : null}
        </section>
        <Button type="submit" loading={create.isPending}>
          Publish and open batch
        </Button>
      </form>
    </div>
  );
}
