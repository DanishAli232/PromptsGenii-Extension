import type { ReactNode } from 'react'
import { Menu, MenuItem } from '@/components/ui/menu'
import { Spinner } from '@/components/ui/spinner'
import {
  collectionSvg,
  logout as logoutSvg,
  positionRightSvg,
  positionSvg,
  settings as settingsSvg,
} from '@/components/icons/v1'
import { asset, ASSETS } from '@/lib/assets'
import type { Side } from '@/lib/types'

interface SidebarHeaderProps {
  side: Side
  fabVisible: boolean
  signedIn: boolean
  showLicenseManagement: boolean
  loggingOut: boolean
  onToggleSide: () => void
  onToggleFab: () => void
  onOpenApiKeys: () => void
  onOpenLibrary: () => void
  onOpenLicenseManagement: () => void
  onLogout: () => void
}

/**
 * v1's `.panelDiv`: icon and label side by side, 4px apart, 11px text in
 * #797979 — both turning #7856d9 together on hover.
 */
function PanelButton({
  icon,
  label,
  onClick,
  title,
}: {
  icon: ReactNode
  label: string
  onClick?: () => void
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title ?? label}
      className="group flex cursor-pointer items-center gap-1 text-[11px] text-textcolor transition-colors hover:text-magic outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="relative top-px grid place-items-center text-textcolor transition-colors group-hover:text-magic">
        {icon}
      </span>
      <span className="relative top-px font-bold">{label}</span>
    </button>
  )
}

const keyIcon = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    fill="currentColor"
    viewBox="0 0 16 16"
  >
    <path d="M0 8a4 4 0 0 1 7.465-2H14a.5.5 0 0 1 .354.146l1.5 1.5a.5.5 0 0 1 0 .708l-1.5 1.5a.5.5 0 0 1-.708 0L13 9.207l-.646.647a.5.5 0 0 1-.708 0L11 9.207l-.646.647a.5.5 0 0 1-.354.146H7.465A4 4 0 0 1 0 8m4-3a3 3 0 1 0 2.712 4.285A.5.5 0 0 1 7.163 9h2.63l.853-.854a.5.5 0 0 1 .708 0l.646.647.646-.647a.5.5 0 0 1 .708 0l.646.647.793-.793-1-1h-6.63a.5.5 0 0 1-.451-.285A3 3 0 0 0 4 5" />
    <path d="M4 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0" />
  </svg>
)

const shieldIcon = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    fill="currentColor"
    viewBox="0 0 16 16"
  >
    <path d="M5.338 1.59a61 61 0 0 0-2.837.856.48.48 0 0 0-.328.39c-.554 4.157.726 7.19 2.253 9.188a10.7 10.7 0 0 0 2.287 2.233c.346.244.652.42.893.533q.18.085.293.118a1 1 0 0 0 .101.025 1 1 0 0 0 .1-.025q.114-.034.294-.118c.24-.113.547-.29.893-.533a10.7 10.7 0 0 0 2.287-2.233c1.527-1.997 2.807-5.031 2.253-9.188a.48.48 0 0 0-.328-.39c-.651-.213-1.75-.56-2.837-.855C9.552 1.29 8.531 1.067 8 1.067c-.53 0-1.552.223-2.662.524" />
  </svg>
)

const eyeIcon = (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="14"
    height="14"
    fill="currentColor"
    viewBox="0 0 16 16"
  >
    <path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8q-.086.13-.195.288c-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z" />
    <path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0" />
  </svg>
)

export function SidebarHeader({
  side,
  fabVisible,
  signedIn,
  showLicenseManagement,
  loggingOut,
  onToggleSide,
  onToggleFab,
  onOpenApiKeys,
  onOpenLibrary,
  onOpenLicenseManagement,
  onLogout,
}: SidebarHeaderProps) {
  return (
    <header className="flex items-center justify-between border-b border-[rgb(43,45,59)] py-1 pr-3 pl-2.5">
      {/* v1 sized the wordmark at exactly 150px. */}
      <img
        src={asset(ASSETS.wordmark)}
        alt="PromptsGenii"
        className="w-[150px] shrink-0 object-contain object-left"
      />

      <div className="flex flex-row items-center gap-[17px]">
        <Menu
          trigger={({ toggle }) => (
            <PanelButton icon={settingsSvg} label="Settings" onClick={toggle} />
          )}
        >
          {({ close }) => (
            <>
              <MenuItem
                icon={keyIcon}
                onClick={() => {
                  close()
                  onOpenApiKeys()
                }}
              >
                API Key
              </MenuItem>

              {showLicenseManagement && (
                <MenuItem
                  icon={shieldIcon}
                  onClick={() => {
                    close()
                    onOpenLicenseManagement()
                  }}
                >
                  License Management
                </MenuItem>
              )}

              {signedIn && (
                <MenuItem
                  icon={collectionSvg}
                  onClick={() => {
                    close()
                    onOpenLibrary()
                  }}
                >
                  Prompts Library
                </MenuItem>
              )}

              <MenuItem
                icon={eyeIcon}
                onClick={() => {
                  close()
                  onToggleFab()
                }}
              >
                {fabVisible ? 'Hide Widget' : 'Show Widget'}
              </MenuItem>
            </>
          )}
        </Menu>

        <PanelButton
          icon={side === 'right' ? positionSvg : positionRightSvg}
          label="Position"
          title={`Dock to the ${side === 'right' ? 'left' : 'right'}`}
          onClick={onToggleSide}
        />

        {signedIn && (
          <PanelButton
            icon={loggingOut ? <Spinner size={16} /> : logoutSvg}
            label="Logout"
            onClick={onLogout}
          />
        )}
      </div>
    </header>
  )
}
