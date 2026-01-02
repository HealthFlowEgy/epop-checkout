'use client';

import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { useTranslations, useLocale } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PaymentMethodSelector } from '@/components/payment/PaymentMethodSelector';
import { CardPaymentForm } from '@/components/payment/CardPaymentForm';
import { FawryPayment } from '@/components/payment/FawryPayment';
import { OPayPayment } from '@/components/payment/OPayPayment';
import { MeezaPayment } from '@/components/payment/MeezaPayment';
import { InstapayPayment } from '@/components/payment/InstapayPayment';
import { PaymentSuccess } from '@/components/payment/PaymentSuccess';
import { PaymentError } from '@/components/payment/PaymentError';
import { formatCurrency } from '@/lib/utils';
import { 
  CreditCard, 
  Store, 
  Wallet, 
  Building2, 
  Banknote,
  Loader2,
  Lock,
  Globe
} from 'lucide-react';

/**
 * Hosted Checkout Page
 * 
 * URL: /checkout/[sessionToken]
 * 
 * Supports:
 * - Card payments (Visa, MC, Meeza)
 * - Fawry reference code
 * - OPay wallet (QR + R2P)
 * - Meeza QR
 * - InstaPay
 * 
 * Features:
 * - Arabic/English localization
 * - Mobile responsive
 * - Real-time payment status
 * - Error handling
 */

interface CheckoutSession {
  id: string;
  amount: number;
  currency: string;
  description: string;
  merchantName: string;
  merchantNameAr: string;
  merchantLogo?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  enabledPaymentMethods: string[];
  metadata: Record<string, any>;
  expiresAt: string;
}

interface PaymentMethod {
  id: string;
  name: string;
  nameAr: string;
  icon: React.ReactNode;
  description: string;
  descriptionAr: string;
}

const PAYMENT_METHODS: PaymentMethod[] = [
  {
    id: 'card',
    name: 'Credit/Debit Card',
    nameAr: 'بطاقة ائتمان',
    icon: <CreditCard className="h-6 w-6" />,
    description: 'Visa, Mastercard, Meeza',
    descriptionAr: 'فيزا، ماستركارد، ميزة',
  },
  {
    id: 'fawry',
    name: 'Fawry',
    nameAr: 'فوري',
    icon: <Store className="h-6 w-6" />,
    description: 'Pay at any Fawry outlet',
    descriptionAr: 'ادفع في أي منفذ فوري',
  },
  {
    id: 'opay',
    name: 'OPay',
    nameAr: 'أوباي',
    icon: <Wallet className="h-6 w-6" />,
    description: 'Pay with OPay wallet',
    descriptionAr: 'ادفع بمحفظة أوباي',
  },
  {
    id: 'meeza_qr',
    name: 'Meeza',
    nameAr: 'ميزة',
    icon: <Building2 className="h-6 w-6" />,
    description: 'Scan QR with Meeza app',
    descriptionAr: 'امسح QR بتطبيق ميزة',
  },
  {
    id: 'instapay',
    name: 'InstaPay',
    nameAr: 'انستاباي',
    icon: <Banknote className="h-6 w-6" />,
    description: 'Instant bank transfer',
    descriptionAr: 'تحويل بنكي فوري',
  },
];

type PaymentState = 'selecting' | 'processing' | 'success' | 'error' | 'pending';

export default function CheckoutPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const locale = useLocale();
  const t = useTranslations('Checkout');
  const isRtl = locale === 'ar';

  const sessionToken = params.sessionToken as string;

  const [session, setSession] = useState<CheckoutSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedMethod, setSelectedMethod] = useState<string | null>(null);
  const [paymentState, setPaymentState] = useState<PaymentState>('selecting');
  const [paymentResult, setPaymentResult] = useState<any>(null);

  // Fetch session data
  useEffect(() => {
    fetchSession();
  }, [sessionToken]);

  const fetchSession = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/checkout/sessions/${sessionToken}`);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Session not found');
      }

      const data = await response.json();
      setSession(data.data);

      // Check if session expired
      if (new Date(data.data.expiresAt) < new Date()) {
        setError(t('sessionExpired'));
      }
    } catch (err: any) {
      setError(err.message || t('loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleMethodSelect = (methodId: string) => {
    setSelectedMethod(methodId);
  };

  const handlePaymentSuccess = (result: any) => {
    setPaymentResult(result);
    setPaymentState('success');
  };

  const handlePaymentError = (errorMessage: string) => {
    setPaymentResult({ error: errorMessage });
    setPaymentState('error');
  };

  const handlePaymentPending = (result: any) => {
    setPaymentResult(result);
    setPaymentState('pending');
  };

  const handleBack = () => {
    setSelectedMethod(null);
    setPaymentState('selecting');
  };

  const toggleLocale = () => {
    const newLocale = locale === 'ar' ? 'en' : 'ar';
    window.location.href = `/${newLocale}/checkout/${sessionToken}`;
  };

  // Filter enabled payment methods
  const availableMethods = session
    ? PAYMENT_METHODS.filter(m => session.enabledPaymentMethods.includes(m.id))
    : [];

  // Render loading state
  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 space-y-4">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-6 w-1/2" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render error state
  if (error || !session) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="p-6 text-center">
            <div className="text-red-500 mb-4">
              <svg className="h-16 w-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2">{t('error')}</h2>
            <p className="text-gray-600">{error || t('sessionNotFound')}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Render success state
  if (paymentState === 'success') {
    return (
      <PaymentSuccess
        amount={session.amount}
        currency={session.currency}
        transactionId={paymentResult?.transactionId}
        redirectUrl={session.metadata?.successUrl}
      />
    );
  }

  // Render error state
  if (paymentState === 'error') {
    return (
      <PaymentError
        message={paymentResult?.error}
        onRetry={handleBack}
      />
    );
  }

  return (
    <div className={`min-h-screen bg-gray-50 ${isRtl ? 'rtl' : 'ltr'}`} dir={isRtl ? 'rtl' : 'ltr'}>
      {/* Header */}
      <header className="bg-white border-b">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {session.merchantLogo ? (
              <img src={session.merchantLogo} alt="" className="h-8" />
            ) : (
              <div className="h-8 w-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-white font-bold text-sm">
                  {(session.merchantName || 'HP').charAt(0)}
                </span>
              </div>
            )}
            <span className="font-medium">
              {isRtl ? session.merchantNameAr : session.merchantName}
            </span>
          </div>
          <button
            onClick={toggleLocale}
            className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
          >
            <Globe className="h-4 w-4" />
            {locale === 'ar' ? 'EN' : 'العربية'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-lg mx-auto px-4 py-6">
        {/* Order Summary */}
        <Card className="mb-6">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg">{t('orderSummary')}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex justify-between items-center">
              <span className="text-gray-600">{session.description}</span>
              <span className="text-2xl font-bold">
                {formatCurrency(session.amount, session.currency, locale)}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Payment Method Selection or Payment Form */}
        {!selectedMethod ? (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">{t('selectPaymentMethod')}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {availableMethods.map((method) => (
                <button
                  key={method.id}
                  onClick={() => handleMethodSelect(method.id)}
                  className="w-full p-4 border rounded-lg hover:border-primary hover:bg-primary/5 transition-colors flex items-center gap-4 text-left"
                >
                  <div className="text-primary">{method.icon}</div>
                  <div className="flex-1">
                    <div className="font-medium">
                      {isRtl ? method.nameAr : method.name}
                    </div>
                    <div className="text-sm text-gray-500">
                      {isRtl ? method.descriptionAr : method.description}
                    </div>
                  </div>
                  <svg
                    className={`h-5 w-5 text-gray-400 ${isRtl ? 'rotate-180' : ''}`}
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              ))}
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">
                {isRtl 
                  ? availableMethods.find(m => m.id === selectedMethod)?.nameAr
                  : availableMethods.find(m => m.id === selectedMethod)?.name
                }
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={handleBack}>
                {t('changeMethod')}
              </Button>
            </CardHeader>
            <CardContent>
              {selectedMethod === 'card' && (
                <CardPaymentForm
                  sessionToken={sessionToken}
                  amount={session.amount}
                  currency={session.currency}
                  onSuccess={handlePaymentSuccess}
                  onError={handlePaymentError}
                />
              )}
              {selectedMethod === 'fawry' && (
                <FawryPayment
                  sessionToken={sessionToken}
                  amount={session.amount}
                  currency={session.currency}
                  customerPhone={session.customerPhone}
                  onSuccess={handlePaymentPending}
                  onError={handlePaymentError}
                />
              )}
              {selectedMethod === 'opay' && (
                <OPayPayment
                  sessionToken={sessionToken}
                  amount={session.amount}
                  currency={session.currency}
                  customerPhone={session.customerPhone}
                  onSuccess={handlePaymentPending}
                  onError={handlePaymentError}
                />
              )}
              {selectedMethod === 'meeza_qr' && (
                <MeezaPayment
                  sessionToken={sessionToken}
                  amount={session.amount}
                  currency={session.currency}
                  onSuccess={handlePaymentPending}
                  onError={handlePaymentError}
                />
              )}
              {selectedMethod === 'instapay' && (
                <InstapayPayment
                  sessionToken={sessionToken}
                  amount={session.amount}
                  currency={session.currency}
                  onSuccess={handlePaymentPending}
                  onError={handlePaymentError}
                />
              )}
            </CardContent>
          </Card>
        )}

        {/* Security Badge */}
        <div className="mt-6 flex items-center justify-center gap-2 text-sm text-gray-500">
          <Lock className="h-4 w-4" />
          <span>{t('securedBy')}</span>
          <span className="font-medium text-gray-700">HealthPay</span>
        </div>
      </main>

      {/* Footer */}
      <footer className="fixed bottom-0 left-0 right-0 bg-white border-t py-3">
        <div className="max-w-lg mx-auto px-4 flex items-center justify-center gap-4 text-xs text-gray-500">
          <a href="/terms" className="hover:underline">{t('terms')}</a>
          <span>•</span>
          <a href="/privacy" className="hover:underline">{t('privacy')}</a>
        </div>
      </footer>
    </div>
  );
}
