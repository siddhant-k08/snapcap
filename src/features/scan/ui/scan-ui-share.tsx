import Ionicons from '@expo/vector-icons/Ionicons'
import * as Sharing from 'expo-sharing'
import { useRef, useState } from 'react'
import { View, type ViewInstance } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import type { Verdict } from '@/features/market/asset'
import type { Price } from '@/features/market/data-access/use-market'
import type { Candidate } from '@/features/market/resolve'
import { cardChange, cardVerdict } from '@/features/scan/share'
import { formatUsd } from '@/features/scan/ui/format'
import { Sparkline } from '@/features/scan/ui/sparkline'
import { Avatar } from '@/features/ui/avatar'
import { Brackets } from '@/features/ui/brackets'
import { useColors } from '@/features/ui/colors'
import { Mark } from '@/features/ui/mark'
import { Press } from '@/features/ui/press'
import { Txt } from '@/features/ui/text'

// Drawn at 360 points and saved at 1080 pixels wide: sharp in any chat, 4:5 like a phone photo.
const WIDTH = 360

interface CardProps {
  closes: number[] | undefined
  lookalikes: number
  price: Price
  token: Candidate
  verdict: Verdict['label'] | undefined
}

/** The card itself: always the dark field card, whatever the app theme, so a shared find looks the same everywhere. */
function Card({ closes, lookalikes, price, token, verdict }: CardProps) {
  const colors = useColors()
  const change = cardChange(price.change24h)
  const trust = cardVerdict(verdict, lookalikes)

  return (
    <View style={{ backgroundColor: colors.hero, height: WIDTH * 1.25, padding: 10, width: WIDTH }}>
      <Brackets color={colors.lime} inset={4}>
        <View style={{ gap: 18, height: WIDTH * 1.25 - 20, padding: 22 }}>
          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
            <Mark size={22} />
            <Txt style={{ color: colors.onHero }} variant="label">
              Snapcap
            </Txt>
          </View>

          <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12 }}>
            <Avatar image={token.image} size={52} symbol={token.symbol} />
            <View style={{ flex: 1 }}>
              <Txt numberOfLines={1} style={{ color: colors.onHero }} variant="heading">
                {token.name}
              </Txt>
              <Txt style={{ color: colors.heroMuted }}>{token.symbol}</Txt>
            </View>
          </View>

          <View style={{ gap: 2 }}>
            <Txt numberOfLines={1} style={{ color: colors.onHero, fontSize: 40, lineHeight: 46 }} variant="monoLarge">
              {formatUsd(price.usd)}
            </Txt>
            {change ? (
              <Txt style={{ color: (price.change24h ?? 0) >= 0 ? colors.lime : '#FF8A80' }} variant="mono">
                {change}
              </Txt>
            ) : null}
          </View>

          {closes && closes.length > 1 ? <Sparkline closes={closes} /> : null}

          <View style={{ flex: 1 }} />
          {trust ? (
            <View style={{ alignItems: 'center', flexDirection: 'row', gap: 8 }}>
              <Ionicons
                color={verdict === 'Original' ? colors.lime : colors.heroMuted}
                name={verdict === 'Original' ? 'shield-checkmark' : verdict === 'Lookalike' ? 'warning' : 'help-circle'}
                size={18}
              />
              <Txt style={{ color: colors.onHero, flex: 1 }} variant="small">
                {trust}
              </Txt>
            </View>
          ) : null}
          <Txt style={{ color: colors.heroMuted }} variant="caption">
            Live price from CoinGecko. Spotted with Snapcap on Solana.
          </Txt>
        </View>
      </Brackets>
    </View>
  )
}

/**
 * A share button for the sheet. The card is laid out off screen as soon as the sheet opens, so the token's picture
 * has loaded by the time it is captured.
 */
export function ScanUiShare(props: CardProps) {
  const colors = useColors()
  const card = useRef<ViewInstance>(null)
  const [busy, setBusy] = useState(false)

  const share = async () => {
    setBusy(true)
    try {
      const uri = await captureRef(card, { format: 'png', result: 'tmpfile', width: WIDTH * 3 })
      await Sharing.shareAsync(uri, { dialogTitle: `Share ${props.token.symbol}`, mimeType: 'image/png' })
    } catch {
      // Closing the share sheet or a failed capture leaves nothing to report.
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <Press
        accessibilityHint="Shares a picture of this token's price and trust check"
        accessibilityLabel={`Share ${props.token.symbol}`}
        accessibilityRole="button"
        disabled={busy}
        hitSlop={8}
        onPress={() => void share()}
        style={{
          alignItems: 'center',
          backgroundColor: colors.raised,
          borderRadius: 22,
          height: 44,
          justifyContent: 'center',
          opacity: busy ? 0.5 : 1,
          width: 44,
        }}
      >
        <Ionicons color={colors.ink} name="share-social-outline" size={20} />
      </Press>
      <View
        collapsable={false}
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        ref={card}
        style={{ left: -10_000, position: 'absolute', top: 0 }}
      >
        <Card {...props} />
      </View>
    </>
  )
}
