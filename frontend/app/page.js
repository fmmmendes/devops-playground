'use client';

import { useEffect, useState } from 'react';

export default function Home() {
  const [out, setOut] = useState('loading...');

  useEffect(() => {
    fetch('/api/hello')
      .then((r) => r.json())
      .then((d) => setOut(JSON.stringify(d, null, 2)))
      .catch((e) => setOut('backend error: ' + e));
  }, []);

  return (
    <main>
      <h1>devops-playground</h1>
      <pre>{out}</pre>
    </main>
  );
}
