/** Generic React overlay host for one notice center. */
import { type ReactElement } from 'react';
import type { Notice, NoticeCenter } from '../index.js';
/** Props for a centered stack rendered from one notice center. */
export interface NoticeHostProps {
    readonly center: NoticeCenter;
    readonly t: (key: string) => string;
    /** Package badge for notices that belong to a plugin bundle. */
    readonly pluginOf?: (notice: Notice) => string | undefined;
    /** Navigation callback invoked before the clicked notice is dismissed. */
    readonly onPluginClick?: (notice: Notice, plugin: string) => void;
    /** Side effect after a notice is dismissed or its badge navigates away. */
    readonly onDismiss?: (notice: Notice) => void;
}
/**
 * Render the current notice stack ordered by the center.
 * @param props - notice center, translator and optional plugin badge hooks.
 * @returns the visible notice stack, or null while empty.
 */
export declare function NoticeHost({ center, t, pluginOf, onPluginClick, onDismiss, }: NoticeHostProps): ReactElement | null;
