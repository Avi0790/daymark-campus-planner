import { Button } from "../ui";

export function QueryError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div className="query-error" role="alert">
      <p>
        <strong>Couldn't load this page.</strong> {error.message}
      </p>
      <Button onClick={retry}>Try again</Button>
    </div>
  );
}
