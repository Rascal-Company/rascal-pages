"use client";

interface StatusMessagesProps {
  error: string | null;
  success: boolean;
}

export default function StatusMessages({
  error,
  success,
}: StatusMessagesProps) {
  return (
    <>
      {error && (
        <div className="mb-4 rounded-md bg-destructive/10 p-4">
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {success && (
        <div className="mb-4 rounded-md bg-success-subtle p-4">
          <p className="text-sm text-success-strong">Muutokset tallennettu!</p>
        </div>
      )}
    </>
  );
}
