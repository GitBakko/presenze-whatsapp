import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { History } from "lucide-react";
import { PageTitle } from "@/components/PageTitle";

function text(value: string): string {
  return value.replace(/\*\*/g, "").replace(/`/g, "");
}

export default async function ChangelogPage() {
  const markdown = await readFile(join(process.cwd(), "CHANGELOG.md"), "utf8");
  const lines = markdown.split(/\r?\n/);

  return (
    <div className="max-w-4xl">
      <PageTitle icon={History}>Changelog</PageTitle>
      <p className="mt-2 text-sm text-on-surface-variant">Funzionalità, correzioni e note operative di ogni versione.</p>
      <article aria-label="Contenuto changelog" className="mt-6 space-y-3 border-y border-outline-variant/60 py-6">
        {lines.map((line, index) => {
          if (!line.trim()) return <div key={index} className="h-2" aria-hidden="true" />;
          if (line.startsWith("### ")) return <h3 key={index} className="pt-3 text-base font-semibold text-on-surface">{text(line.slice(4))}</h3>;
          if (line.startsWith("## ")) return <h2 key={index} className="pt-4 font-display text-xl font-semibold text-primary">{text(line.slice(3))}</h2>;
          if (line.startsWith("# ")) return <h1 key={index} className="font-display text-2xl font-semibold text-primary">{text(line.slice(2))}</h1>;
          if (line.trimStart().startsWith("- ")) {
            return (
              <div key={index} className="flex gap-3 pl-4 text-sm leading-6 text-on-surface-variant">
                <span aria-hidden="true" className="text-primary">•</span>
                <span>{text(line.trimStart().slice(2))}</span>
              </div>
            );
          }
          return <p key={index} className="text-sm leading-6 text-on-surface-variant">{text(line)}</p>;
        })}
      </article>
    </div>
  );
}
