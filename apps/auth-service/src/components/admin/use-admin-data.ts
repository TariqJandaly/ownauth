import { useCallback, useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-client";

export interface AdminQuery<T> {
	data: T | null;
	error: string | null;
	loading: boolean;
	reload: () => Promise<void>;
}

export function useAdminData<T>(path: string): AdminQuery<T> {
	const [data, setData] = useState<T | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [loading, setLoading] = useState(true);

	const reload = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			setData(await adminApi<T>(path));
		} catch (caught) {
			setError(caught instanceof Error ? caught.message : String(caught));
		} finally {
			setLoading(false);
		}
	}, [path]);

	useEffect(() => {
		void reload();
	}, [reload]);

	return { data, error, loading, reload };
}
