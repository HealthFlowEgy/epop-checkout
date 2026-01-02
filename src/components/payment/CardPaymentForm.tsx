'use client';

import { useState, useRef, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Loader2, Lock, CreditCard, AlertCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface CardPaymentFormProps {
  sessionToken: string;
  amount: number;
  currency: string;
  onSuccess: (result: any) => void;
  onError: (error: string) => void;
}

interface CardData {
  number: string;
  expiry: string;
  cvc: string;
  name: string;
}

export function CardPaymentForm({
  sessionToken,
  amount,
  currency,
  onSuccess,
  onError,
}: CardPaymentFormProps) {
  const t = useTranslations('Card');
  const locale = useLocale();
  const isRtl = locale === 'ar';

  const [cardData, setCardData] = useState<CardData>({
    number: '',
    expiry: '',
    cvc: '',
    name: '',
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Partial<CardData>>({});
  const [cardType, setCardType] = useState<string | null>(null);
  const [threeDSUrl, setThreeDSUrl] = useState<string | null>(null);

  // Format card number with spaces
  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length) {
      return parts.join(' ');
    } else {
      return value;
    }
  };

  // Format expiry date
  const formatExpiry = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    
    if (v.length >= 2) {
      return v.substring(0, 2) + ' / ' + v.substring(2, 4);
    }
    return v;
  };

  // Detect card type
  const detectCardType = (number: string) => {
    const cleanNumber = number.replace(/\s/g, '');
    
    if (/^4/.test(cleanNumber)) return 'visa';
    if (/^5[1-5]/.test(cleanNumber)) return 'mastercard';
    if (/^50/.test(cleanNumber)) return 'meeza';
    if (/^6/.test(cleanNumber)) return 'meeza';
    
    return null;
  };

  // Handle input changes
  const handleChange = (field: keyof CardData, value: string) => {
    let formattedValue = value;

    if (field === 'number') {
      formattedValue = formatCardNumber(value);
      setCardType(detectCardType(formattedValue));
    } else if (field === 'expiry') {
      formattedValue = formatExpiry(value);
    } else if (field === 'cvc') {
      formattedValue = value.replace(/\D/g, '').substring(0, 4);
    }

    setCardData(prev => ({ ...prev, [field]: formattedValue }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
  };

  // Validate card data
  const validate = (): boolean => {
    const newErrors: Partial<CardData> = {};

    // Card number validation
    const cleanNumber = cardData.number.replace(/\s/g, '');
    if (!cleanNumber || cleanNumber.length < 16) {
      newErrors.number = t('invalidCardNumber');
    }

    // Expiry validation
    const expiryParts = cardData.expiry.split('/').map(p => p.trim());
    if (expiryParts.length !== 2) {
      newErrors.expiry = t('invalidExpiry');
    } else {
      const month = parseInt(expiryParts[0], 10);
      const year = parseInt('20' + expiryParts[1], 10);
      const now = new Date();
      const expiry = new Date(year, month - 1);
      
      if (month < 1 || month > 12 || expiry < now) {
        newErrors.expiry = t('cardExpired');
      }
    }

    // CVC validation
    if (!cardData.cvc || cardData.cvc.length < 3) {
      newErrors.cvc = t('invalidCvc');
    }

    // Name validation
    if (!cardData.name || cardData.name.length < 2) {
      newErrors.name = t('invalidName');
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) return;

    setLoading(true);

    try {
      const response = await fetch('/api/payments/card', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionToken,
          card: {
            number: cardData.number.replace(/\s/g, ''),
            expiryMonth: cardData.expiry.split('/')[0].trim(),
            expiryYear: '20' + cardData.expiry.split('/')[1].trim(),
            cvc: cardData.cvc,
            holderName: cardData.name,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || t('paymentFailed'));
      }

      // Handle 3D Secure
      if (data.data.status === 'requires_action' && data.data.redirectUrl) {
        setThreeDSUrl(data.data.redirectUrl);
        return;
      }

      // Payment successful
      if (data.data.status === 'succeeded') {
        onSuccess(data.data);
      } else {
        throw new Error(t('paymentFailed'));
      }
    } catch (err: any) {
      onError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Handle 3DS completion
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === '3ds_complete') {
        setThreeDSUrl(null);
        if (event.data.success) {
          onSuccess(event.data.result);
        } else {
          onError(event.data.error || t('threeDsFailed'));
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Render 3DS iframe
  if (threeDSUrl) {
    return (
      <div className="space-y-4">
        <Alert>
          <Lock className="h-4 w-4" />
          <AlertDescription>{t('threeDsVerification')}</AlertDescription>
        </Alert>
        <div className="relative w-full h-96 border rounded-lg overflow-hidden">
          <iframe
            src={threeDSUrl}
            className="absolute inset-0 w-full h-full"
            title="3D Secure Verification"
          />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Card Number */}
      <div className="space-y-2">
        <Label htmlFor="cardNumber">{t('cardNumber')}</Label>
        <div className="relative">
          <Input
            id="cardNumber"
            type="text"
            placeholder="1234 5678 9012 3456"
            value={cardData.number}
            onChange={(e) => handleChange('number', e.target.value)}
            maxLength={19}
            className={`pl-10 text-lg ${errors.number ? 'border-red-500' : ''}`}
            dir="ltr"
          />
          <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          {cardType && (
            <img
              src={`/images/cards/${cardType}.svg`}
              alt={cardType}
              className="absolute right-3 top-1/2 -translate-y-1/2 h-6"
            />
          )}
        </div>
        {errors.number && (
          <p className="text-sm text-red-500 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            {errors.number}
          </p>
        )}
      </div>

      {/* Expiry and CVC */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="expiry">{t('expiry')}</Label>
          <Input
            id="expiry"
            type="text"
            placeholder="MM / YY"
            value={cardData.expiry}
            onChange={(e) => handleChange('expiry', e.target.value)}
            maxLength={7}
            className={errors.expiry ? 'border-red-500' : ''}
            dir="ltr"
          />
          {errors.expiry && (
            <p className="text-sm text-red-500 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              {errors.expiry}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="cvc">{t('cvc')}</Label>
          <Input
            id="cvc"
            type="text"
            placeholder="123"
            value={cardData.cvc}
            onChange={(e) => handleChange('cvc', e.target.value)}
            maxLength={4}
            className={errors.cvc ? 'border-red-500' : ''}
            dir="ltr"
          />
          {errors.cvc && (
            <p className="text-sm text-red-500 flex items-center gap-1">
              <AlertCircle className="h-3 w-3" />
              {errors.cvc}
            </p>
          )}
        </div>
      </div>

      {/* Cardholder Name */}
      <div className="space-y-2">
        <Label htmlFor="name">{t('cardholderName')}</Label>
        <Input
          id="name"
          type="text"
          placeholder={t('namePlaceholder')}
          value={cardData.name}
          onChange={(e) => handleChange('name', e.target.value.toUpperCase())}
          className={errors.name ? 'border-red-500' : ''}
        />
        {errors.name && (
          <p className="text-sm text-red-500 flex items-center gap-1">
            <AlertCircle className="h-3 w-3" />
            {errors.name}
          </p>
        )}
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        className="w-full"
        size="lg"
        disabled={loading}
      >
        {loading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('processing')}
          </>
        ) : (
          <>
            <Lock className="mr-2 h-4 w-4" />
            {t('pay', { amount: formatCurrency(amount, currency, locale) })}
          </>
        )}
      </Button>

      {/* Security Note */}
      <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
        <Lock className="h-3 w-3" />
        <span>{t('securityNote')}</span>
      </div>
    </form>
  );
}
