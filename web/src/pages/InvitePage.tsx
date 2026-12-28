import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { errorText } from '../api/errors'
import { acceptInviteMutation, getInviteOptions, listFriendsOptions } from '../api/generated/@tanstack/react-query.gen'
import { Button, buttonLook } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ErrorNotice } from '../components/ui/Notice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'

export function InvitePage({ token, onAccepted }: { token: string; onAccepted: (friend: string) => void }) {
  const queryClient = useQueryClient()
  const invite = useQuery({ ...getInviteOptions({ path: { token } }), staleTime: 0 })
  const accept = useMutation({
    ...acceptInviteMutation(),
    onSuccess: async (friend) => {
      await queryClient.invalidateQueries({ queryKey: listFriendsOptions().queryKey })
      onAccepted(friend.id)
    },
  })
  return (
    <QueryView query={invite}>
      {({ from, own }) =>
        own ? (
          <>
            <PageHeader title="This is your own invite" note="Send this link to the person you want to compare with." />
            <Link to="/friends" className={`self-start ${buttonLook()}`}>
              Back to friends
            </Link>
          </>
        ) : (
          <>
            <PageHeader title={`${from} wants to compare training with you`} />
            <Card title="What you share when you accept">
              <p>
                You and {from} both get to see <strong className="font-semibold">all training</strong> of each other:
              </p>
              <ul className="list-disc pl-5">
                <li>every workout, past and future, with every set and your notes</li>
                <li>your records, routines and progress</li>
                <li>your steps and your goals</li>
              </ul>
              <p className="text-muted">
                Your body weight and photos stay private. You can't change anything for each other, and nobody else gets to see it. Either of you can stop at any
                time under Friends.
              </p>
              {accept.isError && <ErrorNotice>{errorText(accept.error)}</ErrorNotice>}
              <div className="flex flex-wrap gap-2">
                <Button look="primary" disabled={accept.isPending} onClick={() => accept.mutate({ path: { token } })}>
                  Share with {from}
                </Button>
                <Link to="/" className={buttonLook()}>
                  No thanks
                </Link>
              </div>
            </Card>
          </>
        )
      }
    </QueryView>
  )
}
