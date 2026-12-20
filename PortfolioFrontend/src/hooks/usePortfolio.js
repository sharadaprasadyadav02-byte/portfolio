import { useEffect, useState } from "react";
import { getPortfolio } from "../api/portfolioApi";

export default function usePortfolio() {
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    getPortfolio()
      .then((data) => {
        if (mounted) {
          setPortfolio(data);
          setError("");
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err.message || "Unable to load portfolio");
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  return { portfolio, loading, error };
}
