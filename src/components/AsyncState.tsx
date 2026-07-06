import { AlertCircle, LoaderCircle } from "lucide-react";

export function AsyncState({ loading, error }: { loading: boolean; error: string | null }) {
  if (loading) {
    return (
      <div className="async-state">
        <LoaderCircle className="spin" size={20} />
        Loading workspace…
      </div>
    );
  }
  if (error) {
    return (
      <div className="async-state error">
        <AlertCircle size={20} />
        {error}
      </div>
    );
  }
  return null;
}
