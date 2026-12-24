import { PAY_CHECKS } from "@/lib/payChecks";
import { usePhotos } from "./Viewing";

type Props = { roomKey: string; ticks: string[]; onTicks: (ticks: string[]) => void; onPhotos: () => void };

export function PayChecks({ roomKey, ticks, onTicks, onPhotos }: Props) {
  const { photos } = usePhotos(roomKey, "movein");
  const left = PAY_CHECKS.length - ticks.length;

  return (
    <section className="border-t border-edge px-4 py-5 sm:px-8">
      <h2 className="text-2xl leading-7">Before you transfer</h2>
      <p className="text-muted" aria-live="polite">
        {left ? `${left} left. Do not pay until all are ticked.` : "All done. Keep the receipt and the chat."}
      </p>
      <ul className="mt-2 divide-y divide-edge">
        {PAY_CHECKS.map(({ id, text, note, link }) => (
          <li key={id} className="py-1">
            <label className="flex min-h-11 items-center gap-3 py-1 font-semibold">
              <input
                type="checkbox"
                className="size-6 shrink-0 accent-accent"
                checked={ticks.includes(id)}
                onChange={(event) => onTicks(event.target.checked ? [...ticks, id] : ticks.filter((tick) => tick !== id))}
              />
              {text}
            </label>
            {link && (
              <p className="pb-2 pl-9 text-sm text-muted">
                {note}{" "}
                <a className="link" href={link.url} target="_blank" rel="noreferrer">
                  {link.label}
                </a>
              </p>
            )}
          </li>
        ))}
      </ul>
      {(!left || photos.length > 0) && (
        <div className="mt-3 rounded-md border border-edge bg-sand p-4">
          <h3 className="text-lg font-bold">Moving in?</h3>
          <p>Take photos on day one to protect your deposit.</p>
          <button type="button" id="open-photos" className="secondary press mt-3" onClick={onPhotos}>
            {photos.length ? "Open move-in photos" : "Take move-in photos"}
          </button>
        </div>
      )}
    </section>
  );
}
