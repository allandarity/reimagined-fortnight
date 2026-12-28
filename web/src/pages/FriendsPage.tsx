import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { Check, Copy, Link2 } from 'lucide-react'
import { useRef, useState } from 'react'
import { errorText } from '../api/errors'
import type { Friend, Invite } from '../api/generated'
import {
  createInviteMutation,
  listFriendsOptions,
  listInvitesOptions,
  removeFriendMutation,
  revokeInviteMutation,
} from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Dialog } from '../components/ui/Dialog'
import { Input } from '../components/ui/Field'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { formatMoment } from '../lib/dates'

export function FriendsPage() {
  const friends = useQuery(listFriendsOptions())
  const invites = useQuery(listInvitesOptions())
  const [leaving, setLeaving] = useState<Friend>()
  return (
    <>
      <PageHeader
        title="Friends"
        note="Friends see all of each other's training: every workout with its notes, steps and goals. Body weight and photos stay private, and nobody else sees anything."
      />
      <QueryView query={friends} waitFor={[invites]}>
        {(all) => (
          <>
            {all.length === 0 ? (
              <p className="text-muted">Nobody yet. Send someone an invite to compare your training.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {all.map((friend) => (
                  <li key={friend.id} className="flex">
                    <Card title={friend.name} note={`Sharing since ${formatMoment(friend.since)}`} className="w-full">
                      <div className="flex flex-wrap gap-2">
                        <Link to="/friends/$id" params={{ id: friend.id }} className={buttonLook('primary')}>
                          Compare
                        </Link>
                        <Link to="/" search={{ person: friend.id }} className={buttonLook()}>
                          See their training
                        </Link>
                        <Button onClick={() => setLeaving(friend)}>Stop sharing</Button>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            )}
            <Invites invites={invites.data ?? []} />
          </>
        )}
      </QueryView>
      {leaving && <StopSharing friend={leaving} onClose={() => setLeaving(undefined)} />}
    </>
  )
}

function Invites({ invites }: { invites: Invite[] }) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: listInvitesOptions().queryKey })
  const create = useMutation({ ...createInviteMutation(), onSuccess: refresh })
  const revoke = useMutation({ ...revokeInviteMutation(), onSettled: refresh })
  const error = create.error ?? revoke.error
  return (
    <Card
      title="Invite someone"
      note="Each link is for one person and works for a week. Send it only to who you mean: whoever opens it first can accept it."
      actions={
        <Button look="primary" disabled={create.isPending} onClick={() => create.mutate({})}>
          <Link2 aria-hidden className="size-4" />
          Make a link
        </Button>
      }
    >
      {error != null && <ErrorNotice>{errorText(error)}</ErrorNotice>}
      {invites.length > 0 && (
        <ul className="flex flex-col gap-3">
          {invites.map((invite) => (
            <li key={invite.token}>
              <InviteLink invite={invite} onRevoke={() => revoke.mutate({ path: { token: invite.token } })} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function InviteLink({ invite, onRevoke }: { invite: Invite; onRevoke: () => void }) {
  const [copied, setCopied] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  const url = `${window.location.origin}/invites/${invite.token}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
    } catch {
      // Browsers can refuse, and don't offer it at all without https. Selected, it can be copied by hand.
      field.current?.select()
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input ref={field} readOnly aria-label="Invite link" value={url} onFocus={(event) => event.target.select()} className="min-w-0 flex-1 basis-64" />
      <Button onClick={copy}>
        {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
        {copied ? 'Copied' : 'Copy'}
      </Button>
      <Button onClick={onRevoke}>Withdraw</Button>
      <span className="basis-full text-sm text-muted">Works until {formatMoment(invite.expiresAt)}</span>
    </div>
  )
}

function StopSharing({ friend, onClose }: { friend: Friend; onClose: () => void }) {
  const queryClient = useQueryClient()
  const remove = useMutation({
    ...removeFriendMutation(),
    onSuccess: async () => {
      onClose()
      await queryClient.invalidateQueries()
    },
  })
  return (
    <Dialog title={`Stop sharing with ${friend.name}?`} onClose={onClose}>
      <p className="text-sm text-muted">
        You no longer see each other's training, starting right away. To share again, one of you has to send a new invite.
      </p>
      {remove.isError && <ErrorNotice>{errorText(remove.error)}</ErrorNotice>}
      <div className="flex justify-end gap-2">
        <Button onClick={onClose}>Keep sharing</Button>
        <Button look="danger" disabled={remove.isPending} onClick={() => remove.mutate({ path: { id: friend.id } })}>
          Stop sharing
        </Button>
      </div>
    </Dialog>
  )
}
