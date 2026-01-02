'use client';

import { useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, QrCode, RefreshCw, Clock, Smartphone } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import QRCode from 'qrcode.react';

interface MeezaPaymentProps {
  sessionToken: string;
  amount: number;
  currency: string;
  onSuccess: (result: any) => void;
  onError: (error: string) => void;
}

interface MeezaResult {
  transactionId: string;
  qrCodeData: string;
  expiresAt: string;
  status: string;
}

export function MeezaPayment({
  sessionToken,
  amount,
  currency,
  onSuccess,
  onError,
}: MeezaPaymentProps) {
  const t = useTranslations('Meeza');
  const locale = useLocale();
  const isRtl = locale === 'ar';

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<MeezaResult | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);

  // Auto-generate QR on mount
  useEffect(() => {
    generateQR();
  }, []);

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
    if (!result?.transactionId) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/payments/meeza/status?transactionId=${result.transactionId}`);
        const data = await response.json();

        if (data.data.status === 'CAPTURED') {
          clearInterval(pollInterval);
          onSuccess(data.data);
        } else if (data.data.status === 'FAILED' || data.data.status === 'EXPIRED') {
          clearInterval(pollInterval);
          onError(t('paymentFailed'));
        }
      } catch (err) {
        // Continue polling on error
      }
    }, 3000);

    return () => clearInterval(pollInterval);
  }, [result?.transactionId]);

  const generateQR = async () => {
    setLoading(true);

    try {
      const response = await fetch('/api/payments/meeza', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionToken }),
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
    if (!result?.transactionId) return;

    setCheckingStatus(true);
    try {
      const response = await fetch(`/api/payments/meeza/status?transactionId=${result.transactionId}`);
      const data = await response.json();

      if (data.data.status === 'CAPTURED') {
        onSuccess(data.data);
      } else if (data.data.status === 'FAILED') {
        onError(t('paymentFailed'));
      }
    } catch (err) {
      // Ignore
    } finally {
      setCheckingStatus(false);
    }
  };

  const regenerateQR = () => {
    setResult(null);
    generateQR();
  };

  // Loading state
  if (loading && !result) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="h-12 w-12 animate-spin text-blue-600 mb-4" />
        <p className="text-gray-600">{t('generating')}</p>
      </div>
    );
  }

  // Show QR code
  if (result) {
    return (
      <div className="space-y-6">
        {/* Meeza Logo */}
        <div className="flex justify-center">
          <img src="/images/meeza-logo.png" alt="Meeza" className="h-10" />
        </div>

        {/* Timer */}
        {timeRemaining !== null && timeRemaining > 0 && (
          <Alert className="bg-blue-50 border-blue-200">
            <Clock className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              {t('expiresIn')}: <span className="font-mono font-bold">{formatTime(timeRemaining)}</span>
            </AlertDescription>
          </Alert>
        )}

        {/* QR Code */}
        <div className="flex flex-col items-center space-y-4">
          <div className="p-4 bg-white rounded-xl border-2 border-blue-200 shadow-lg">
            <QRCode
              value={result.qrCodeData}
              size={200}
              level="H"
              includeMargin
              fgColor="#1e3a5f"
            />
          </div>
          
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-900">
              {formatCurrency(amount, currency, locale)}
            </div>
            <p className="text-sm text-gray-500">{t('scanWithMeeza')}</p>
          </div>
        </div>

        {/* Instructions */}
        <div className="space-y-3">
          <h4 className="font-medium">{t('howToPay')}</h4>
          <ol className={`space-y-2 text-sm text-gray-600 ${isRtl ? 'pr-4' : 'pl-4'}`}>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-medium">1</span>
              <span>{t('step1')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-medium">2</span>
              <span>{t('step2')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-medium">3</span>
              <span>{t('step3')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-xs font-medium">4</span>
              <span>{t('step4')}</span>
            </li>
          </ol>
        </div>

        {/* Supported Banks */}
        <div className="space-y-2">
          <p className="text-sm text-gray-500 text-center">{t('supportedBanks')}</p>
          <div className="flex flex-wrap justify-center gap-2">
            {['NBE', 'Banque Misr', 'CIB', 'QNB', 'AAIB'].map(bank => (
              <span key={bank} className="px-2 py-1 bg-gray-100 rounded text-xs text-gray-600">
                {bank}
              </span>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            className="flex-1 gap-2"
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
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={regenerateQR}
          >
            <QrCode className="h-4 w-4" />
            {t('newQR')}
          </Button>
        </div>
      </div>
    );
  }

  return null;
}
