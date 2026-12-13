import { z } from "zod";
import { route, body, ok, paramId, HttpError } from "@/lib/route";
import { Note, NOTE_TYPES } from "@/models";
import { audit } from "@/lib/audit";

const schema = z.object({
  type: z.enum(NOTE_TYPES).optional(),
  content: z.string().min(1).max(2000).optional(),
  visibleToParent: z.boolean().optional(),
});

// Only the author can edit; the previous version is kept in `history`.
export const PATCH = route(["teacher"], async (req, { user, params }) => {
  const data = await body(req, schema);
  const note = await Note.findById(paramId(params));
  if (!note) throw new HttpError(404, "الملاحظة مش موجودة");
  if (String(note.teacher) !== user.id) throw new HttpError(403, "مش مسموح تعدل ملاحظة مدرس تاني");
  if (Object.keys(data).length === 0) return ok({ note });
  note.history.push({ type: note.type, content: note.content, visibleToParent: note.visibleToParent, editedAt: new Date(), editedBy: user.id });
  Object.assign(note, data);
  await note.save();
  await audit(user.id, "note_edited", "Note", note._id, undefined, req);
  return ok({ note });
});
