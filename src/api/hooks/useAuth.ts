import { useMutation } from "@tanstack/react-query";
import { authApi } from "../auth/auth.api";

export const useLogin = () => {
  return useMutation({
    mutationFn: authApi.login,
    onSuccess: () => {},
  });
};
