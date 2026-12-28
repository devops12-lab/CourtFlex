import { useState } from "react";
import type { SessionDetail, SessionParticipant, SkillLevel } from "@courtflex/api";
import { ApiError, useSetPlayerGroup } from "@courtflex/api";
import { Button, Field, Select, Sheet, Textarea, useToast } from "@courtflex/ui";
import { skillLabels } from "./labels";

type PlayerLevel = Exclude<SkillLevel, "all">;

/** The host moves one player to a group, or sets their level for this session. */
export function PlayerGroupSheet({
  session,
  participant,
  onClose,
}: {
  session: SessionDetail;
  participant: SessionParticipant | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={participant !== null}
      onClose={onClose}
      title={participant ? `${participant.player.name}'s group` : "Group"}
      description="This changes this session only, not the player's profile or ratings."
    >
      {participant && (
        <GroupForm key={participant.id} session={session} participant={participant} onClose={onClose} />
      )}
    </Sheet>
  );
}

function GroupForm({
  session,
  participant: p,
  onClose,
}: {
  session: SessionDetail;
  participant: SessionParticipant;
  onClose: () => void;
}) {
  const save = useSetPlayerGroup(session.id);
  const toast = useToast();
  const groups = session.skill_groups?.groups ?? [];
  const asked = groups.find((g) => g.id === p.preferred_group_id);
  const [group, setGroup] = useState(p.group_id ?? p.suggested_group_id ?? "");
  const [level, setLevel] = useState<PlayerLevel | "">(p.event_level ?? "");
  const [reason, setReason] = useState("");
  const fieldError = (name: string) => (save.error instanceof ApiError ? save.error.field(name) : undefined);
  // The server says why the player doesn't fit; then the host gives a reason.
  const needsReason = fieldError("reason") !== undefined || reason !== "";

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(
          {
            participantId: p.id,
            // Changing only the level lets CourtFlex find the group again.
            ...(group !== (p.group_id ?? "") ? { group_id: group || null } : {}),
            ...(level !== (p.event_level ?? "") ? { level: level || null } : {}),
            ...(reason.trim() ? { reason: reason.trim() } : {}),
          },
          {
            onSuccess: () => {
              toast({ tone: "success", message: `${p.player.name} updated.` });
              onClose();
            },
          },
        );
      }}
    >
      {asked && <p className="text-sm text-line-dim">Asked for {asked.name} when registering.</p>}
      <Field label="Group" error={fieldError("group_id")}>
        {(f) => (
          <Select {...f} value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="">No group (doesn't play)</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
                {g.id === p.suggested_group_id ? " (suggested)" : ""}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Level in this session" error={fieldError("level")}>
        {(f) => (
          <Select {...f} value={level} onChange={(e) => setLevel(e.target.value as PlayerLevel | "")}>
            <option value="">From their profile</option>
            {(["beginner", "novice", "intermediate", "advanced", "pro"] as const).map((l) => (
              <option key={l} value={l}>
                {skillLabels[l]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {needsReason && (
        <Field label="Reason" error={fieldError("reason")}>
          {(f) => (
            <Textarea
              {...f}
              value={reason}
              maxLength={300}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Playing with family"
            />
          )}
        </Field>
      )}
      {save.error && !needsReason && !fieldError("group_id") && (
        <p role="alert" className="text-sm text-signal-red">
          {save.error.message}
        </p>
      )}
      <div className="flex gap-3">
        <Button type="submit" variant="primary" size="lg" className="flex-1" loading={save.isPending}>
          Save
        </Button>
        <Button size="lg" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
