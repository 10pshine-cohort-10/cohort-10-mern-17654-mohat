import { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { AuthContext } from "./AuthContext.js";
import {
  ApiError,
  setAuthToken,
  setUnauthorizedHandler,
} from "../services/apiClient.js";
import * as authService from "../services/authService.js";
import {
  clearStoredToken,
  getStoredToken,
  storeToken,
} from "../services/tokenStorage.js";

const UNAUTHORIZED_STATUS = 401;

/**

 * @param {{ children: import('react').ReactNode }} props
 * @returns {import('react').ReactElement}
 */
const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
 
  const [status, setStatus] = useState(() =>
    getStoredToken() ? "loading" : "anonymous",
  );

  const clearSession = useCallback(() => {
    setAuthToken(null);
    clearStoredToken();
    setUser(null);
    setStatus("anonymous");
  }, []);

  const startSession = useCallback((nextUser, token) => {
    setAuthToken(token);
    storeToken(token);
    setUser(nextUser);
    setStatus("authenticated");
  }, []);

  
  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);


  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();
    setAuthToken(token);
    authService
      .fetchCurrentUser(controller.signal)
      .then((currentUser) => {
        setUser(currentUser);
        setStatus("authenticated");
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === UNAUTHORIZED_STATUS) {
          clearSession();
          return;
        }
        
        setAuthToken(null);
        setStatus("anonymous");
      });

    return () => controller.abort();
  }, [clearSession]);

  const signIn = useCallback(
    async (credentials) => {
      const { user: nextUser, token } = await authService.login(credentials);
      startSession(nextUser, token);
    },
    [startSession],
  );

  
  const signUp = useCallback(
    async ({ name, email, password }) => {
      await authService.signup({ name, email, password });
      await signIn({ email, password });
    },
    [signIn],
  );

  const value = useMemo(
    () => ({ user, status, signIn, signUp, signOut: clearSession }),
    [user, status, signIn, signUp, clearSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export default AuthProvider;
