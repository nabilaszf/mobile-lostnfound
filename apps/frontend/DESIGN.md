# LostNFound Mobile Design System — Monochrome Operational Editorial

## Aesthetic & Architecture
- **Outer Frame & Sheet**: `#050505` obsidian dark header (`SafeAreaView edges={['top']}`) housing status pills (`Online` / `Offline`, `Antrean: N`) above a `#FFFFFF` floating rounded sheet (`borderTopLeftRadius: 28, borderTopRightRadius: 28`).
- **Color Tokens**:
  - `surfaceDark`: `#050505` / CTA fill `#0A0A0A`
  - `surfaceCard`: `#FFFFFF`, `surfaceSubtle`: `#FAFAFA`, `surfaceMuted`: `#F5F5F5`
  - `border`: `#E5E5E5`, `borderStrong`: `#D4D4D4`, `borderFocus`: `#0A0A0A`
  - `text`: `#0A0A0A`, `textSecondary`: `#404040`, `textMuted`: `#737373`, `textInverse`: `#FFFFFF`
- **Status Badges**: High-contrast monochrome badges (`#0A0A0A` fill / `#FFFFFF` text, or `#F5F5F5` / `#FFFFFF` with `#D4D4D4` border) instead of rainbow hues.
- **Typography**: `Poppins` (`400`, `500`, `600`, `700`) for all UI copy and `JetBrainsMono_500Medium` for `#ID`, `EXT xxx`, `client_ref`, and `[HTTP xxx]` codes.
- **Icons**: `lucide-react-native` (`1.8`–`2.0` stroke width).
- **No-Photo Fallback**: Displays `item.title` on `#FAFAFA` / `#E5E5E5` container instead of ticket codes.
- **Offline-First & Resilience**: `SecureStore` JWT, `AsyncStorage` read cache with `saved_at` banner shown only on `NetworkException`, FIFO `WriteQueueStorage` + `SyncService` with `X-Idempotency-Key`, and HTTP-default room polling (`6s`) for Vercel Serverless compatibility.
