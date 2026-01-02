'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

export default function CheckoutPage() {
  const searchParams = useSearchParams();
  const sessionToken = searchParams.get('session');
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [selectedMethod, setSelectedMethod] = useState<string>('card');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (sessionToken) {
      fetchSession(sessionToken);
    } else {
      setLoading(false);
      setError('No payment session provided');
    }
  }, [sessionToken]);

  const fetchSession = async (token: string) => {
    try {
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/payments/${token}`);
      if (response.ok) {
        const data = await response.json();
        setSession(data);
      } else {
        setError('Invalid payment session');
      }
    } catch (err) {
      setError('Failed to load payment session');
    } finally {
      setLoading(false);
    }
  };

  const paymentMethods = [
    { id: 'card', name: 'Credit/Debit Card', icon: '💳', description: 'Visa, Mastercard' },
    { id: 'meeza', name: 'Meeza', icon: '🏦', description: 'Egyptian Debit Card' },
    { id: 'fawry', name: 'Fawry', icon: '🏪', description: 'Pay at any Fawry outlet' },
    { id: 'instapay', name: 'InstaPay', icon: '📱', description: 'Bank Transfer' },
    { id: 'opay', name: 'OPay', icon: '💰', description: 'OPay Wallet' },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="spinner w-12 h-12 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading payment...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="payment-card max-w-md w-full text-center">
          <div className="text-red-500 text-5xl mb-4">⚠️</div>
          <h1 className="text-xl font-bold text-gray-800 mb-2">Payment Error</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-bold text-primary">HealthPay</h1>
          <p className="text-gray-600">Secure Payment Checkout</p>
        </div>

        {/* Order Summary */}
        <div className="payment-card mb-6">
          <h2 className="text-lg font-semibold mb-4">Order Summary</h2>
          <div className="flex justify-between items-center py-3 border-b">
            <span className="text-gray-600">Amount</span>
            <span className="text-2xl font-bold text-primary">
              {session?.amount ? (session.amount / 100).toFixed(2) : '0.00'} EGP
            </span>
          </div>
          {session?.description && (
            <p className="text-sm text-gray-500 mt-2">{session.description}</p>
          )}
        </div>

        {/* Payment Methods */}
        <div className="payment-card mb-6">
          <h2 className="text-lg font-semibold mb-4">Select Payment Method</h2>
          <div className="space-y-3">
            {paymentMethods.map((method) => (
              <button
                key={method.id}
                onClick={() => setSelectedMethod(method.id)}
                className={`payment-method-btn w-full ${
                  selectedMethod === method.id ? 'active' : ''
                }`}
              >
                <span className="text-2xl mr-3">{method.icon}</span>
                <div className="text-left flex-1">
                  <div className="font-medium">{method.name}</div>
                  <div className="text-sm text-gray-500">{method.description}</div>
                </div>
                {selectedMethod === method.id && (
                  <span className="text-primary">✓</span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Pay Button */}
        <button className="w-full bg-primary text-white py-4 rounded-lg font-semibold text-lg hover:bg-primary/90 transition-colors">
          Pay {session?.amount ? (session.amount / 100).toFixed(2) : '0.00'} EGP
        </button>

        {/* Security Notice */}
        <div className="text-center mt-6 text-sm text-gray-500">
          <p>🔒 Secured by HealthPay</p>
          <p className="mt-1">Your payment information is encrypted</p>
        </div>
      </div>
    </div>
  );
}
