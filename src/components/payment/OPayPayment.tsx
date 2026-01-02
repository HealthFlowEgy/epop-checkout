'use client';

import { useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, QrCode, Smartphone, RefreshCw, Clock, CheckCircle2 } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import QRCode from 'qrcode.react';

interface OPayPaymentProps {
  sessionToken: string;
  amount: number;
  currency: string;
  customerPhone?: string;
  onSuccess: (result: any) => void;
  onError: (error: string) => void;
}

interface OPayResult {
  orderNo: string;
  qrCodeUrl: string;
  qrCodeData: string;
  expiresAt: string;
  status: string;
}

export function OPayPayment({
  sessionToken,
  amount,
  currency,
  customerPhone,
  onSuccess,
  onError,
}: OPayPaymentProps) {
  const t = useTranslations('OPay');
  const locale = useLocale();
  const isRtl = locale === 'ar';

  const [phone, setPhone] = useState(customerPhone || '');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<OPayResult | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Countdown timer
  useEffect(() => {
    if (!result?.expiresAt) return;

    const timer = setInterval(() => {
      const remaining = Math.max(0, new Date(result.expiresAt).getTime() - Date.now());
      setTimeRemaining(Math.floor(remaining / 1000));

      if (remaining <= 0) {
        clearInterval(timer);
        onError(t('expired'));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [result?.expiresAt]);

  // Poll payment status
  useEffect(() => {
    if (!result?.orderNo) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/payments/opay/status?orderNo=${result.orderNo}`);
        const data = await response.json();

        if (data.data.status === 'SUCCESS') {
          clearInterval(pollInterval);
          onSuccess(data.data);
        } else if (data.data.status === 'FAIL') {
          clearInterval(pollInterval);
          onError(t('paymentFailed'));
        }
      } catch (err) {
        // Continue polling on error
      }
    }, 3000); // Poll every 3 seconds

    return () => clearInterval(pollInterval);
  }, [result?.orderNo]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!phone || phone.length < 11) {
      onError(t('invalidPhone'));
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/payments/opay', {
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
    } catch (err: any) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const checkStatus = async () => {
    if (!result?.orderNo) return;

    setCheckingStatus(true);
    try {
      const response = await fetch(`/api/payments/opay/status?orderNo=${result.orderNo}`);
      const data = await response.json();

      if (data.data.status === 'SUCCESS') {
        onSuccess(data.data);
      } else if (data.data.status === 'FAIL') {
        onError(t('paymentFailed'));
      }
    } catch (err) {
      // Ignore
    } finally {
      setCheckingStatus(false);
    }
  };

  // Show QR code after creation
  if (result) {
    return (
      <div className="space-y-6">
        {/* Timer */}
        {timeRemaining !== null && timeRemaining > 0 && (
          <Alert className="bg-amber-50 border-amber-200">
            <Clock className="h-4 w-4 text-amber-600" />
            <AlertDescription className="text-amber-800">
              {t('expiresIn')}: <span className="font-mono font-bold">{formatTime(timeRemaining)}</span>
            </AlertDescription>
          </Alert>
        )}

        {/* QR Code */}
        <div className="flex flex-col items-center space-y-4">
          <div className="p-4 bg-white rounded-xl border-2 shadow-lg">
            {result.qrCodeData ? (
              <QRCode
                value={result.qrCodeData}
                size={200}
                level="H"
                includeMargin
                imageSettings={{
                  src: '/images/opay-logo.png',
                  x: undefined,
                  y: undefined,
                  height: 40,
                  width: 40,
                  excavate: true,
                }}
              />
            ) : (
              <img src={result.qrCodeUrl} alt="QR Code" className="w-48 h-48" />
            )}
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold">
              {formatCurrency(amount, currency, locale)}
            </div>
            <p className="text-sm text-gray-500">{t('scanWithOPay')}</p>
          </div>
        </div>

        {/* Instructions */}
        <div className="bg-green-50 rounded-lg p-4 space-y-2">
          <div className="flex items-center gap-2 text-green-700 font-medium">
            <Smartphone className="h-5 w-5" />
            {t('pushNotificationSent')}
          </div>
          <p className="text-sm text-green-600">
            {t('checkOPayApp')}
          </p>
        </div>

        {/* Manual Steps */}
        <div className="space-y-3">
          <h4 className="font-medium">{t('howToPay')}</h4>
          <ol className={`space-y-2 text-sm text-gray-600 ${isRtl ? 'pr-4' : 'pl-4'}`}>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-medium">1</span>
              <span>{t('step1')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-medium">2</span>
              <span>{t('step2')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-medium">3</span>
              <span>{t('step3')}</span>
            </li>
          </ol>
        </div>

        {/* Check Status Button */}
        <Button
          variant="outline"
          className="w-full gap-2"
          onClick={checkStatus}
          disabled={checkingStatus}
        >
          {checkingStatus ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {t('checkStatus')}
        </Button>

        {/* Download App */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => window.open('https://play.google.com/store/apps/details?id=com.opay.consumer', '_blank')}
          >
            <img src="/images/google-play.svg" alt="Google Play" className="h-5 mr-2" />
            Android
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => window.open('https://apps.apple.com/app/opay/id1484534741', '_blank')}
          >
            <img src="/images/app-store.svg" alt="App Store" className="h-5 mr-2" />
            iOS
          </Button>
        </div>
      </div>
    );
  }

  // Phone input form
  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="text-center mb-4">
        <img src="/images/opay-logo.png" alt="OPay" className="h-12 mx-auto mb-2" />
        <p className="text-sm text-gray-600">{t('description')}</p>
      </div>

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
        className="w-full bg-green-500 hover:bg-green-600"
        size="lg"
        disabled={loading || phone.length < 11}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('generating')}
          </>
        ) : (
          <>
            <QrCode className="mr-2 h-4 w-4" />
            {t('generateQR')}
          </>
        )}
      </Button>
    </form>
  );
}
