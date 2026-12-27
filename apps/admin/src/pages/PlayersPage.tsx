import { Page } from '@/components/common/Page'
import { PlayerLookup } from '@/features/players/PlayerLookup'
export function PlayersPage() {
  return (
    <Page title="Players" caption="Java and Bedrock accounts across all realms">
      <PlayerLookup />
    </Page>
  )
}
