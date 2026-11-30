import { useState, type CSSProperties } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "next-i18next/pages";
import { BanIcon, ImageUpIcon, LoaderIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { useNotifyError } from "@/viewmodels/useNotify";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ctpColor } from "@/models/domain/ctpColors";
import { CTP_QUALITIES, CTP_TYPES, type CtpQuality, type CtpType } from "@/models/domain/enums";
import type { Catalog, Ctp, CtpTypeInfo } from "@/models/domain/types";
import { adminApi } from "@/models/api/admin";
import { ASSET_MAX_BYTES } from "@/models/schemas/admin";
import { useCatalogViewModel } from "@/viewmodels/useCatalogViewModel";
import { useCtpNames } from "@/viewmodels/useCtpNames";
import { CtpQualityFx } from "@/views/shared/CtpQualityFx";
import { Hint } from "@/views/shared/Hint";
import { LoadingState } from "@/views/shared/LoadingState";

type Draft = { id?: string; type: CtpType; quality: CtpQuality; imagePath: string; active: boolean };
/** Tipo de CTP em edição (sem `code` = tipo novo). */
type TypeDraft = { code?: string; name: string; nameEn: string; colors: Record<CtpQuality, string>; active: boolean };
const NEW_TYPE_COLORS: Record<CtpQuality, string> = { NORMAL: "#9CA3AF", MIGHTY: "#6B7280", BRILLIANT: "#374151" };
const TYPES: Record<string, "image/png" | "image/webp" | "image/jpeg"> = { "image/png": "image/png", "image/webp": "image/webp", "image/jpeg": "image/jpeg" };
const dataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(file);
});

/** Foto do CTP num medalhão redondo com anel e brilho na cor do CTP (em vez da caixa quadrada). */
function CtpMedallion({ ctp }: { ctp: Ctp }) {
  const color = ctpColor(ctp);
  return (
    <span className="size-16 shrink-0 justify-self-start rounded-full" style={{ boxShadow: `0 0 18px -4px ${color}` }}>
      <Avatar
        className="isolate size-16 bg-[radial-gradient(circle,var(--secondary)_0%,var(--card)_75%)] ring-2 ring-offset-2 ring-offset-card after:hidden"
        style={{ "--tw-ring-color": color } as CSSProperties}
      >
        <AvatarImage src={ctp.imagePath || undefined} alt="" className="object-contain p-1.5" />
        <AvatarFallback className="bg-transparent font-heading text-xs">CTP</AvatarFallback>
        <CtpQualityFx quality={ctp.quality} color={color} className="inset-1.5" />
      </Avatar>
    </span>
  );
}

export function CtpAdminView() {
  const { t } = useTranslation(["admin", "common"]);
  const names = useCtpNames();
  const notifyError = useNotifyError();
  // `raw`: o editor vê o `active` de cada CTP como está no cadastro (mesmo com o tipo desativado).
  const catalog = useCatalogViewModel({ raw: true });
  const ctpTypes = catalog.ctpTypes;
  const [typeDraft, setTypeDraft] = useState<TypeDraft | null>(null);
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [uploading, setUploading] = useState(false);
  const save = useMutation({
    mutationFn: (value: Draft) => {
      const { id, ...body } = value;
      return id ? adminApi.updateCtp(id, body) : adminApi.createCtp(body);
    },
    onSuccess: () => {
      // Cor e nome do tipo vêm do catálogo: recarrega em vez de montar o CTP aqui.
      qc.invalidateQueries({ queryKey: ["catalog"] });
      setDraft(null);
      toast.success(t("admin:common.saved"));
    },
    onError: (e: Error) => notifyError(e),
  });
  /** Exclusão definitiva: as equipes e reservas que usavam o CTP ficam sem CTP. */
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteCtp(id),
    onSuccess: (_, id) => {
      qc.setQueryData<Catalog>(["catalog"], (current) => current && { ...current, ctps: current.ctps.filter((ctp) => ctp.id !== id) });
      qc.invalidateQueries({ queryKey: ["cycle"] });
      toast.success(t("admin:ctps.deleted"));
    },
    onError: (e: Error) => notifyError(e),
  });
  const saveType = useMutation({
    mutationFn: ({ code, ...body }: TypeDraft) =>
      code ? adminApi.updateCtpType(code, { ...body, nameEn: body.nameEn || null }) : adminApi.createCtpType({ ...body, nameEn: body.nameEn || null }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["catalog"] });
      setTypeDraft(null);
      toast.success(t("admin:common.saved"));
    },
    onError: (e: Error) => notifyError(e),
  });
  const builtin = !!typeDraft?.code && (CTP_TYPES as readonly string[]).includes(typeDraft.code);
  const editType = (type: CtpTypeInfo) =>
    setTypeDraft({ code: type.code, name: type.name, nameEn: type.nameEn ?? "", colors: type.colors, active: type.active });
  const edit = (ctp: Ctp) => setDraft({ id: ctp.id, type: ctp.type, quality: ctp.quality, imagePath: ctp.imagePath, active: ctp.active });
  /** Qualidades ainda livres no tipo (a do próprio CTP em edição continua disponível). */
  const freeQualities = (type: CtpType, exceptId?: string) =>
    CTP_QUALITIES.filter((q) => !catalog.ctps.some((c) => c.type === type && c.quality === q && c.id !== exceptId));
  // O tipo vem do grupo onde o CTP é adicionado: não há o que escolher.
  const add = (type: CtpType) => setDraft({ type, quality: freeQualities(type)[0], imagePath: "", active: true });
  const patchDraft = (patch: Partial<Draft>) => setDraft((current) => current ? { ...current, ...patch } : current);
  const upload = async (file?: File) => {
    if (!file || !draft) return;
    try {
      if (!TYPES[file.type]) throw new Error(t("admin:catalog.badType"));
      if (file.size > ASSET_MAX_BYTES) throw new Error(t("admin:catalog.tooBig"));
      setUploading(true);
      const result = await adminApi.uploadAsset({ fileName: file.name, mimeType: TYPES[file.type], base64: await dataUrl(file) });
      patchDraft({ imagePath: result.imagePath });
      toast.success(t("admin:catalog.uploaded"));
    } catch (error) { notifyError(error); }
    finally { setUploading(false); }
  };

  return <>
    {catalog.isLoading ? <LoadingState /> : catalog.isError ? <Button variant="outline" onClick={() => catalog.refetch()}>{t("common:actions.retry")}</Button> :
      <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-energy/30 p-3">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">{t("admin:ctps.types.help")}</p>
        <Button size="sm" variant="energy" onClick={() => setTypeDraft({ name: "", nameEn: "", colors: NEW_TYPE_COLORS, active: true })}><PlusIcon data-icon="inline-start" />{t("admin:ctps.types.new")}</Button>
      </div>
      {ctpTypes.map((ctpType) => { const type = ctpType.code; return <section key={type} className={cn("flex flex-col gap-3", !ctpType.active && "opacity-60")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex min-w-0 items-center gap-2 font-heading text-lg tracking-wider text-energy uppercase">
            {names.typeName(ctpType)}
            <span className="flex gap-0.5" aria-hidden>{CTP_QUALITIES.map((q) => <span key={q} className="size-3 rounded-full ring-1 ring-border" style={{ backgroundColor: ctpType.colors[q] }} />)}</span>
            {!ctpType.active && <span className="text-xs tracking-normal text-muted-foreground normal-case">{t("admin:catalog.inactive")}</span>}
          </h2>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={() => editType(ctpType)}><PencilIcon data-icon="inline-start" />{t("admin:ctps.types.edit")}</Button>
            {freeQualities(type).length > 0 && <Button size="sm" variant="energy" onClick={() => add(type)}><PlusIcon data-icon="inline-start" />{t("admin:ctps.add")}</Button>}
          </div>
        </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {catalog.ctps.filter((ctp) => ctp.type === type).map((ctp) => <Card key={ctp.id} className={!ctp.active ? "opacity-60" : undefined}>
          <CardHeader className="flex-row items-center gap-3 space-y-0">
            <CtpMedallion ctp={ctp} />
            <div className="min-w-0 flex-1"><CardTitle className="text-base">{names.ctpTypeName(ctp)}</CardTitle><p className="text-sm text-muted-foreground">{t(`common:quality.${ctp.quality}`)}{!ctp.active && ` · ${t("admin:catalog.inactive")}`}</p></div>
          </CardHeader>
          <CardContent className="flex justify-end gap-2">
            <Button size="sm" variant="outline" onClick={() => edit(ctp)}><PencilIcon data-icon="inline-start" />{t("admin:common.edit")}</Button>
            {ctp.active ? <Button size="sm" variant="outline" onClick={() => save.mutate({ id: ctp.id, type: ctp.type, quality: ctp.quality, imagePath: ctp.imagePath, active: false })}><BanIcon data-icon="inline-start" />{t("admin:ctps.deactivate")}</Button> : <Button size="sm" variant="outline" onClick={() => save.mutate({ id: ctp.id, type: ctp.type, quality: ctp.quality, imagePath: ctp.imagePath, active: true })}>{t("admin:ctps.restore")}</Button>}
            <AlertDialog>
              <Hint label={t("admin:ctps.delete")}><AlertDialogTrigger asChild><Button size="icon-sm" variant="ghost" aria-label={t("admin:ctps.delete")}><Trash2Icon className="text-destructive" /></Button></AlertDialogTrigger></Hint>
              <AlertDialogContent>
                <AlertDialogHeader><AlertDialogTitle>{t("admin:ctps.delete")}</AlertDialogTitle><AlertDialogDescription>{t("admin:ctps.deleteConfirm", { name: names.ctpName(ctp) })}</AlertDialogDescription></AlertDialogHeader>
                <AlertDialogFooter><AlertDialogCancel>{t("admin:common.cancel")}</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={() => remove.mutate(ctp.id)}>{t("admin:ctps.delete")}</AlertDialogAction></AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </CardContent>
        </Card>)}
      </div>
      </section>; })}</div>}
    <Dialog open={!!draft} onOpenChange={(open) => !open && setDraft(null)}>
      {draft && <DialogContent>
        <DialogHeader><DialogTitle>{draft.id ? t("admin:ctps.edit") : t("admin:ctps.add")} · {names.typeName(ctpTypes.find((x) => x.code === draft.type) ?? { code: draft.type })}</DialogTitle></DialogHeader>
        <div className="flex flex-col gap-4">
          <Field><FieldLabel>{t("admin:ctps.quality")}</FieldLabel><Select value={draft.quality} onValueChange={(value) => patchDraft({ quality: value as CtpQuality })}><SelectTrigger className="w-full"><SelectValue /></SelectTrigger><SelectContent>{freeQualities(draft.type, draft.id).map((quality) => <SelectItem key={quality} value={quality}>{t(`common:quality.${quality}`)}</SelectItem>)}</SelectContent></Select></Field>
          <div className="flex items-center gap-3">
            <Avatar className="size-20 rounded-none bg-secondary after:hidden"><AvatarImage src={draft.imagePath || undefined} alt="" className="object-contain" /><AvatarFallback>CTP</AvatarFallback></Avatar>
            <div><Input id="ctp-image" type="file" accept="image/png,image/webp,image/jpeg" className="hidden" onChange={(event) => { void upload(event.target.files?.[0]); event.target.value = ""; }} /><Button type="button" variant="outline" asChild disabled={uploading}><label htmlFor="ctp-image" className="cursor-pointer">{uploading ? <LoaderIcon data-icon="inline-start" className="animate-spin" /> : <ImageUpIcon data-icon="inline-start" />}{draft.imagePath ? t("admin:catalog.changePhoto") : t("admin:catalog.addPhoto")}</label></Button><p className="mt-1 text-xs text-muted-foreground">{t("admin:catalog.uploadHint")}</p></div>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setDraft(null)}>{t("admin:common.cancel")}</Button><Button variant="energy" disabled={uploading} loading={save.isPending} onClick={() => save.mutate(draft)}>{t("admin:common.save")}</Button></DialogFooter>
      </DialogContent>}
    </Dialog>
    <Dialog open={!!typeDraft} onOpenChange={(open) => !open && setTypeDraft(null)}>
      {typeDraft && <DialogContent>
        <DialogHeader>
          <DialogTitle>{typeDraft.code ? t("admin:ctps.types.edit") : t("admin:ctps.types.new")}</DialogTitle>
          <DialogDescription>{typeDraft.code ? t("admin:ctps.types.editHelp") : t("admin:ctps.types.newHelp")}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4">
          {/* Os 6 do lançamento têm o nome traduzido pelo site (o espanhol tem nomes próprios): só cor e ativo mudam. */}
          <Field><FieldLabel htmlFor="ctp-type-name">{t("admin:ctps.types.name")}</FieldLabel><Input id="ctp-type-name" maxLength={40} value={builtin ? names.typeName({ code: typeDraft.code! }) : typeDraft.name} disabled={builtin} onChange={(e) => setTypeDraft({ ...typeDraft, name: e.target.value })} />{builtin && <FieldDescription>{t("admin:ctps.types.builtinName")}</FieldDescription>}</Field>
          {!builtin && <Field><FieldLabel htmlFor="ctp-type-name-en">{t("admin:ctps.types.nameEn")}</FieldLabel><Input id="ctp-type-name-en" maxLength={40} value={typeDraft.nameEn} onChange={(e) => setTypeDraft({ ...typeDraft, nameEn: e.target.value })} /></Field>}
          <Field>
            <FieldLabel>{t("admin:ctps.types.colors")}</FieldLabel>
            <div className="grid grid-cols-3 gap-2">
              {CTP_QUALITIES.map((q) => (
                <label key={q} className="flex flex-col items-center gap-1 rounded-md border p-2 text-xs">
                  <input type="color" value={typeDraft.colors[q]} onChange={(e) => setTypeDraft({ ...typeDraft, colors: { ...typeDraft.colors, [q]: e.target.value.toUpperCase() } })} className="h-8 w-full cursor-pointer rounded border-0 bg-transparent p-0" aria-label={t(`common:quality.${q}`)} />
                  {t(`common:quality.${q}`)}
                </label>
              ))}
            </div>
            <FieldDescription>{t("admin:ctps.types.colorsHelp")}</FieldDescription>
          </Field>
          {typeDraft.code && <Field orientation="horizontal"><Switch id="ctp-type-active" checked={typeDraft.active} onCheckedChange={(active) => setTypeDraft({ ...typeDraft, active })} /><FieldLabel htmlFor="ctp-type-active">{t("admin:ctps.types.active")}</FieldLabel></Field>}
        </div>
        <DialogFooter><Button variant="outline" onClick={() => setTypeDraft(null)}>{t("admin:common.cancel")}</Button><Button variant="energy" disabled={!typeDraft.name.trim()} loading={saveType.isPending} onClick={() => saveType.mutate(typeDraft)}>{t("admin:common.save")}</Button></DialogFooter>
      </DialogContent>}
    </Dialog>
  </>;
}
