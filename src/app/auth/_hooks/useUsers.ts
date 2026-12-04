import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { authActions } from "@/app/auth/authSlice";
import { USERS_LIST_STALE_MS } from "@/app/auth/_lib/authConst";

/**
 * Loads every user for a screen that must name or choose people. Call it from a component inside
 * the `users.read` gate. The list is read with `useSelector(authSelect.users)`.
 */
export function useUsers() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      authActions.getAllUsers({
        params: {},
        config: { loadingMsg: "Loading users...", staleTime: USERS_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);
}
