import BlobAvatar from '../BlobAvatar'
import CharmIcon from './CharmIcon'
import { charmOf, isCharmId } from './charms'

/** 하객 표시 — 참을 고른 하객은 참 아이콘, 예전에 얼굴 캐릭터를 고른 하객은 그대로 얼굴 */
export default function SubmissionAvatar({ id, size = 28 }: { id: number | null | undefined; size?: number }) {
  if (isCharmId(id)) return <CharmIcon type={charmOf(id)} size={size} />
  return <BlobAvatar id={id ?? 0} size={size} />
}
