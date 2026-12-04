import { useEffect, useState } from "react";

interface HealthResponse {
  status: string;
  application: string;
  version: string;
  timestamp: string;
}

function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const fetchHealth = async () => {
      try {
        const response = await fetch("/api/health", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error(`HTTP error: ${response.status}`);
        }

        const data: HealthResponse = await response.json();

        setHealth(data);
      } catch (err) {
        if (controller.signal.aborted) return;

        setError(
          err instanceof Error ? err.message : "An unexpected error occurred",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void fetchHealth();

    return () => controller.abort();
  }, []);

  return (
    <main>
      <h1>YUI DataFlow</h1>
      <p>High Volume Data Processing System</p>

      {loading && <p>Connecting to backend...</p>}

      {error && <p>Connection error: {error}</p>}

      {health && (
        <section>
          <h2>Backend Status</h2>
          <p>Status: {health.status}</p>
          <p>Application: {health.application}</p>
          <p>Version: {health.version}</p>
          <p>Timestamp: {health.timestamp}</p>
        </section>
      )}
    </main>
  );
}

export default App;
