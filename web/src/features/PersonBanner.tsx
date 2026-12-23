import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { listFriendsOptions } from '../api/generated/@tanstack/react-query.gen'
import { usePerson } from '../lib/person'

/** Whose training this is, whenever it isn't your own. */
export function PersonBanner() {
  const person = usePerson()
  const friends = useQuery({ ...listFriendsOptions(), enabled: person != null })
  if (!person) return null
  const name = friends.data?.find((friend) => friend.id === person)?.name ?? 'someone else'
  return (
    <div role="status" className="border-b border-line bg-other/12">
      <p className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 text-sm">
        <span>
          You are looking at the training of <strong className="font-semibold">{name}</strong>.
        </span>
        <Link to="/friends/$id" params={{ id: person }} search={{ person: undefined }} className="font-medium underline">
          Compare with yours
        </Link>
        <Link to="/" search={{ person: undefined }} className="font-medium underline">
          Back to your own
        </Link>
      </p>
    </div>
  )
}
