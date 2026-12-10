"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Loader2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { deleteSitePageAction, saveSitePageAction } from "@/app/admin/_actions/site-pages";

export type PageFormValues = { id?: string; title: string; slug: string; meta_title: string; meta_description: string; body: string; faqs: string; hero_image: string; cta: string; published: boolean };

function F({ label, error, hint, children, className }: { label: string; error?: string; hint?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label>{label}</Label>
      {children}
      {error ? <p className="text-[12px] text-danger">{error}</p> : hint ? <p className="text-[12px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

/** Write or edit a page on the public website (shown at /resources/<slug>). */
export function PageForm({ initial, images, siteUrl }: { initial: PageFormValues; images: readonly string[]; siteUrl: string }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  const [errors, setErrors] = React.useState<Record<string, string[] | undefined>>({});
  const [desc, setDesc] = React.useState(initial.meta_description);
  const err = (k: string) => errors[k]?.[0];

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    start(async () => {
      const res = await saveSitePageAction(fd);
      if (res.ok && res.data) {
        setErrors({});
        toast.success(initial.id ? "Page saved." : "Page created.");
        if (!initial.id) router.push(`/admin/website-pages/${res.data.id}`);
        else router.refresh();
      } else if (!res.ok) {
        setErrors(res.fieldErrors ?? {});
        toast.error(res.error);
      }
    });
  };

  const remove = () => {
    if (!initial.id || !confirm("Delete this page from the website for good? (To hide it for now, untick \"Published\" instead.)")) return;
    start(async () => {
      const res = await deleteSitePageAction(initial.id!);
      if (res.ok) {
        toast.success("Page deleted.");
        router.push("/admin/website-pages");
      } else toast.error(res.error);
    });
  };

  return (
    <form onSubmit={submit} noValidate className="grid gap-5">
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        <F label="Headline" error={err("title")} className="sm:col-span-2"><Input name="title" defaultValue={initial.title} placeholder="Grease Trap Cleaning in Bellaire, TX" /></F>
        <F label="Web address" error={err("slug")} hint={<>Shown at {siteUrl}/resources/<b>this-part</b>. Leave blank to build it from the headline.</>}><Input name="slug" defaultValue={initial.slug} placeholder="grease-trap-cleaning-bellaire" /></F>
        <F label="Header photo"><Select name="hero_image" defaultValue={initial.hero_image}>{images.map((i) => <option key={i} value={i}>{i.replace(/^\/(jobs\/)?/, "").replace(/\.webp$/, "").replace(/[-_]/g, " ")}</option>)}</Select></F>
        <F label="Google title (optional)" error={err("meta_title")} hint="Under 70 characters. Defaults to the headline + “| Sewer Squad”." className="sm:col-span-2"><Input name="meta_title" defaultValue={initial.meta_title} /></F>
        <F label={`Google description (${desc.length}/170)`} error={err("meta_description")} hint="The 1–2 sentences shown under the link in Google. 50–170 characters." className="sm:col-span-2"><Textarea name="meta_description" rows={2} value={desc} onChange={(e) => setDesc(e.target.value)} /></F>
      </Card>
      <Card className="grid gap-4 p-5">
        <F label="Page text" error={err("body")} hint="Start a heading with “## ”, a list item with “- ”, and leave a blank line between paragraphs. Links: [text](/services)."><Textarea name="body" rows={18} defaultValue={initial.body} className="font-mono text-[13px]" /></F>
        <F label="FAQs (optional)" error={err("faqs")} hint="A “Q:” line, then an “A:” line. Blank line between each FAQ."><Textarea name="faqs" rows={6} defaultValue={initial.faqs} className="font-mono text-[13px]" placeholder={"Q: How often should I pump my grease trap?\nA: Most Houston restaurants need service every 90 days."} /></F>
        <F label="Closing line (optional)" error={err("cta")} hint="The highlighted sentence at the end of the page."><Input name="cta" defaultValue={initial.cta} /></F>
      </Card>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-[14px] font-medium"><Checkbox name="published" defaultChecked={initial.published} /> Published (visible on the website)</label>
        <div className="flex flex-wrap gap-2">
          {initial.id && <Button type="button" variant="ghost" onClick={remove} disabled={pending}><Trash2 /> Delete</Button>}
          {initial.id && initial.published && <a href={`${siteUrl}/resources/${initial.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-[14px] font-medium hover:bg-subtle"><ExternalLink className="size-4" /> View on website</a>}
          <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} {initial.id ? "Save page" : "Create page"}</Button>
        </div>
      </div>
    </form>
  );
}
