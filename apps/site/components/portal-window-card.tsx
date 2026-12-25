import { portalWindow, portalWindowStatus } from "@/lib/portal-window";

/** The next transfer window, dated from the server's clock. */
export function PortalWindowCard({ now, link = true }: { now: number; link?: boolean }) {
	return (
		<aside className="ps-lead" aria-label="2027 transfer window">
			<div>
				<span className="ps-label">2027 FBS transfer window · {portalWindowStatus(now)}</span>
				<strong>
					<time dateTime={portalWindow.opens}>January 4</time>–<time dateTime={portalWindow.closes}>13, 2027</time>
				</strong>
				<span>Players must give notice in this window unless an exception applies.</span>
			</div>
			{link ? <a href="/transfer-portal">Dates and exceptions →</a> : <a href="#portal-2027-title">See the exceptions ↓</a>}
		</aside>
	);
}
