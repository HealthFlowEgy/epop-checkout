'use client';

import { useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Copy, Check, MapPin, Clock, Smartphone } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface FawryPaymentProps {
  sessionToken: string;
  amount: number;
  currency: string;
  customerPhone?: string;
  onSuccess: (result: any) => void;
  onError: (error: string) => void;
}

interface FawryResult {
  referenceNumber: string;
  expiresAt: string;
}

export function FawryPayment({
  sessionToken,
  amount,
  currency,
  customerPhone,
  onSuccess,
  onError,
}: FawryPaymentProps) {
  const t = useTranslations('Fawry');
  const locale = useLocale();
  const isRtl = locale === 'ar';

  const [phone, setPhone] = useState(customerPhone || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<FawryResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!phone || phone.length < 11) {
      onError(t('invalidPhone'));
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/payments/fawry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          customerPhone: phone,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || t('createError'));
      }

      setResult(data.data);
      onSuccess(data.data);
    } catch (err: any) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const copyReference = async () => {
    if (result?.referenceNumber) {
      await navigator.clipboard.writeText(result.referenceNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const shareWhatsApp = () => {
    if (result?.referenceNumber) {
      const text = `رقم مرجع فوري: ${result.referenceNumber}\nالمبلغ: ${formatCurrency(amount, currency, locale)}`;
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  // Show reference number after creation
  if (result) {
    const expiresAt = new Date(result.expiresAt);
    const hoursRemaining = Math.ceil((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60));

    return (
      <div className="space-y-6">
        {/* Reference Number Display */}
        <div className="bg-gradient-to-br from-yellow-50 to-orange-50 rounded-xl p-6 text-center border border-yellow-200">
          <div className="text-sm text-gray-600 mb-2">{t('referenceNumber')}</div>
          <div className="text-4xl font-bold tracking-widest text-gray-900 mb-4 font-mono">
            {result.referenceNumber.replace(/(\d{3})/g, '$1 ').trim()}
          </div>
          <div className="flex justify-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={copyReference}
              className="gap-2"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? t('copied') : t('copy')}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={shareWhatsApp}
              className="gap-2"
            >
              <Smartphone className="h-4 w-4" />
              {t('shareWhatsApp')}
            </Button>
          </div>
        </div>

        {/* Amount */}
        <div className="text-center">
          <div className="text-sm text-gray-600">{t('amountToPay')}</div>
          <div className="text-2xl font-bold">
            {formatCurrency(amount, currency, locale)}
          </div>
        </div>

        {/* Expiration */}
        <Alert>
          <Clock className="h-4 w-4" />
          <AlertDescription>
            {t('expiresIn', { hours: hoursRemaining })}
            <br />
            <span className="text-sm text-gray-500">
              {expiresAt.toLocaleDateString(locale, {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </AlertDescription>
        </Alert>

        {/* Instructions */}
        <div className="space-y-3">
          <h4 className="font-medium">{t('instructions')}</h4>
          <ol className={`space-y-2 text-sm text-gray-600 ${isRtl ? 'pr-4' : 'pl-4'}`}>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">1</span>
              <span>{t('step1')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">2</span>
              <span>{t('step2')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">3</span>
              <span>{t('step3')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-medium">4</span>
              <span>{t('step4', { amount: formatCurrency(amount, currency, locale) })}</span>
            </li>
          </ol>
        </div>

        {/* Find Fawry */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={() => window.open('https://www.fawry.com/fawry-outlets/', '_blank')}
          >
            <MapPin className="h-4 w-4" />
            {t('findFawry')}
          </Button>
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={() => window.open('https://www.fawry.com/fawry-app/', '_blank')}
          >
            <Smartphone className="h-4 w-4" />
            {t('fawryApp')}
          </Button>
        </div>
      </div>
    );
  }

  // Phone input form
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="phone">{t('mobileNumber')}</Label>
        <Input
          id="phone"
          type="tel"
          placeholder="01xxxxxxxxx"
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
          maxLength={11}
          className="text-lg"
          dir="ltr"
        />
        <p className="text-xs text-gray-500">{t('phoneHint')}</p>
      </div>

      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={loading || phone.length < 11}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('generating')}
          </>
        ) : (
          t('getReference')
        )}
      </Button>

      <p className="text-xs text-center text-gray-500">
        {t('disclaimer')}
      </p>
    </form>
  );
}
