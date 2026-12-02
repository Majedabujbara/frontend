interface DeleteConfirmBannerProps {
    itemName: string;
    onConfirm: () => void;
    onCancel: () => void;
    /** Optional extra warning shown under the question. */
    warning?: string;
}

export default function DeleteConfirmBanner({
                                                itemName,
                                                onConfirm,
                                                onCancel,
                                                warning,
                                            }: DeleteConfirmBannerProps) {
    return (
        <div role="alert" className="dashboard-alert dashboard-alert-error">
            <p style={{ margin: "0 0 10px" }}>
                Are you sure you want to delete <strong>{itemName}</strong>? This
                action cannot be undone.
            </p>
            {warning && <p style={{ margin: "0 0 10px" }}>{warning}</p>}
            <div className="dashboard-actions-row">
                <button
                    type="button"
                    className="dashboard-primary"
                    onClick={onConfirm}
                >
                    Confirm Delete
                </button>
                <button
                    type="button"
                    className="dashboard-secondary"
                    onClick={onCancel}
                >
                    Cancel
                </button>
            </div>
        </div>
    );
}