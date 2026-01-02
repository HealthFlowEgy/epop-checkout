'use client';

import { useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Loader2, 
  Building2, 
  RefreshCw, 
  Clock, 
  CheckCircle2,
  AlertCircle,
  ArrowRight
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface InstapayPaymentProps {
  sessionToken: string;
  amount: number;
  currency: string;
  onSuccess: (result: any) => void;
  onError: (error: string) => void;
}

interface InstapayResult {
  transactionId: string;
  merchantIpa: string;
  reference: string;
  expiresAt: string;
  status: string;
}

// Egyptian banks supporting InstaPay
const SUPPORTED_BANKS = [
  { code: 'NBE', name: 'National Bank of Egypt', nameAr: 'البنك الأهلي المصري' },
  { code: 'BM', name: 'Banque Misr', nameAr: 'بنك مصر' },
  { code: 'CIB', name: 'CIB', nameAr: 'البنك التجاري الدولي' },
  { code: 'QNB', name: 'QNB Alahli', nameAr: 'بنك قطر الوطني الأهلي' },
  { code: 'AAIB', name: 'Arab African International Bank', nameAr: 'البنك العربي الأفريقي' },
  { code: 'ALEXBANK', name: 'Bank of Alexandria', nameAr: 'بنك الإسكندرية' },
  { code: 'HSBC', name: 'HSBC Egypt', nameAr: 'إتش إس بي سي مصر' },
  { code: 'ABK', name: 'Al Ahli Bank of Kuwait', nameAr: 'البنك الأهلي الكويتي' },
];

export function InstapayPayment({
  sessionToken,
  amount,
  currency,
  onSuccess,
  onError,
}: InstapayPaymentProps) {
  const t = useTranslations('Instapay');
  const locale = useLocale();
  const isRtl = locale === 'ar';

  const [customerIpa, setCustomerIpa] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<InstapayResult | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [paymentSent, setPaymentSent] = useState(false);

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

  // Poll payment status after user confirms they sent payment
  useEffect(() => {
    if (!result?.transactionId || !paymentSent) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await fetch(`/api/payments/instapay/status?transactionId=${result.transactionId}`);
        const data = await response.json();

        if (data.data.status === 'COMPLETED') {
          clearInterval(pollInterval);
          onSuccess(data.data);
        } else if (data.data.status === 'FAILED' || data.data.status === 'EXPIRED') {
          clearInterval(pollInterval);
          onError(t('paymentFailed'));
        }
      } catch (err) {
        // Continue polling on error
      }
    }, 2000); // Poll every 2 seconds for InstaPay (real-time)

    return () => clearInterval(pollInterval);
  }, [result?.transactionId, paymentSent]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate IPA format (username@bankcode or phone@bankcode)
    if (!customerIpa || !customerIpa.includes('@')) {
      onError(t('invalidIpa'));
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/payments/instapay', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          customerIpa,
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
    if (!result?.transactionId) return;

    setCheckingStatus(true);
    try {
      const response = await fetch(`/api/payments/instapay/status?transactionId=${result.transactionId}`);
      const data = await response.json();

      if (data.data.status === 'COMPLETED') {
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

  const confirmPaymentSent = () => {
    setPaymentSent(true);
  };

  // Show payment instructions after R2P request
  if (result) {
    return (
      <div className="space-y-6">
        {/* InstaPay Logo */}
        <div className="flex justify-center">
          <img src="/images/instapay-logo.png" alt="InstaPay" className="h-10" />
        </div>

        {/* Timer */}
        {timeRemaining !== null && timeRemaining > 0 && (
          <Alert className="bg-purple-50 border-purple-200">
            <Clock className="h-4 w-4 text-purple-600" />
            <AlertDescription className="text-purple-800">
              {t('expiresIn')}: <span className="font-mono font-bold">{formatTime(timeRemaining)}</span>
            </AlertDescription>
          </Alert>
        )}

        {/* R2P Notification Sent */}
        <Alert className="bg-green-50 border-green-200">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            {t('requestSent')}
          </AlertDescription>
        </Alert>

        {/* Payment Details */}
        <div className="bg-gray-50 rounded-lg p-4 space-y-3">
          <div className="flex justify-between">
            <span className="text-gray-600">{t('amount')}</span>
            <span className="font-bold text-lg">
              {formatCurrency(amount, currency, locale)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">{t('merchantIpa')}</span>
            <span className="font-mono text-sm">{result.merchantIpa}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-600">{t('reference')}</span>
            <span className="font-mono text-sm">{result.reference}</span>
          </div>
        </div>

        {/* Instructions */}
        <div className="space-y-3">
          <h4 className="font-medium">{t('howToPay')}</h4>
          <ol className={`space-y-2 text-sm text-gray-600 ${isRtl ? 'pr-4' : 'pl-4'}`}>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-medium">1</span>
              <span>{t('step1')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-medium">2</span>
              <span>{t('step2')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-medium">3</span>
              <span>{t('step3')}</span>
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-xs font-medium">4</span>
              <span>{t('step4')}</span>
            </li>
          </ol>
        </div>

        {/* Alternative: Manual Transfer */}
        <div className="border rounded-lg p-4 space-y-2">
          <h5 className="font-medium text-sm">{t('manualTransfer')}</h5>
          <p className="text-xs text-gray-500">{t('manualTransferHint')}</p>
          <div className="flex items-center gap-2 bg-gray-100 rounded p-2">
            <span className="font-mono text-sm flex-1">{result.merchantIpa}</span>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigator.clipboard.writeText(result.merchantIpa)}
            >
              {t('copy')}
            </Button>
          </div>
        </div>

        {/* Actions */}
        {!paymentSent ? (
          <Button
            className="w-full bg-purple-600 hover:bg-purple-700"
            size="lg"
            onClick={confirmPaymentSent}
          >
            {t('iSentPayment')}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        ) : (
          <div className="space-y-3">
            <Alert className="bg-blue-50 border-blue-200">
              <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />
              <AlertDescription className="text-blue-800">
                {t('waitingForConfirmation')}
              </AlertDescription>
            </Alert>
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
          </div>
        )}
      </div>
    );
  }

  // IPA Input Form
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* InstaPay Logo */}
      <div className="text-center">
        <img src="/images/instapay-logo.png" alt="InstaPay" className="h-10 mx-auto mb-2" />
        <p className="text-sm text-gray-600">{t('description')}</p>
      </div>

      {/* Amount Display */}
      <div className="text-center py-4 bg-purple-50 rounded-lg">
        <div className="text-sm text-gray-600">{t('amountToPay')}</div>
        <div className="text-3xl font-bold text-purple-900">
          {formatCurrency(amount, currency, locale)}
        </div>
      </div>

      {/* IPA Input */}
      <div className="space-y-2">
        <Label htmlFor="ipa">{t('yourIpa')}</Label>
        <Input
          id="ipa"
          type="text"
          placeholder="username@nbe"
          value={customerIpa}
          onChange={(e) => setCustomerIpa(e.target.value.toLowerCase())}
          className="text-lg"
          dir="ltr"
        />
        <p className="text-xs text-gray-500">{t('ipaHint')}</p>
      </div>

      {/* Bank Codes */}
      <div className="space-y-2">
        <p className="text-sm text-gray-600">{t('bankCodes')}</p>
        <div className="grid grid-cols-2 gap-2">
          {SUPPORTED_BANKS.slice(0, 6).map(bank => (
            <div 
              key={bank.code}
              className="flex items-center gap-2 p-2 bg-gray-50 rounded text-sm cursor-pointer hover:bg-gray-100"
              onClick={() => {
                const username = customerIpa.split('@')[0] || '';
                setCustomerIpa(`${username}@${bank.code.toLowerCase()}`);
              }}
            >
              <Building2 className="h-4 w-4 text-gray-400" />
              <span className="font-mono text-xs">@{bank.code.toLowerCase()}</span>
              <span className="text-xs text-gray-500 truncate">
                {isRtl ? bank.nameAr : bank.name}
              </span>
            </div>
          ))}
        </div>
      </div>

      <Button
        type="submit"
        className="w-full bg-purple-600 hover:bg-purple-700"
        size="lg"
        disabled={loading || !customerIpa.includes('@')}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('sending')}
          </>
        ) : (
          t('sendRequest')
        )}
      </Button>

      <p className="text-xs text-center text-gray-500">
        {t('disclaimer')}
      </p>
    </form>
  );
}
