import { useEffect, useState } from 'react';

export function useExchangeRate() {
  const [rate, setRate] = useState<number>(1300);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchExchangeRate();
  }, []);

  const fetchExchangeRate = async () => {
    try {
      const response = await fetch(
        'https://api.exchangerate-api.com/v4/latest/USD'
      );
      const data = await response.json();
      if (data.rates && data.rates.KRW) {
        setRate(data.rates.KRW);
      }
    } catch (error) {
      console.error('Error fetching exchange rate:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return { rate, isLoading };
}
