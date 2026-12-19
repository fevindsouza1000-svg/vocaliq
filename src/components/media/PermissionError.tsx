import { Notice } from "@/components/ui/primitives";

export function PermissionError({ kind, error }: { kind: "microphone" | "camera"; error: { message: string; reason: string } }) {
  return (
    <Notice tone="off">
      <p className="font-medium">{error.message}</p>
      {error.reason === "denied" && (
        <p className="mt-1 text-paper-dim">
          Click the lock or site-settings icon in your address bar, allow the {kind}, then try again. VocalIQ never accesses your {kind} without you pressing Start.
        </p>
      )}
      {error.reason === "unsupported" && <p className="mt-1 text-paper-dim">Open VocalIQ over https (or localhost) in a current browser such as Chrome, Edge, Firefox or Safari.</p>}
    </Notice>
  );
}
