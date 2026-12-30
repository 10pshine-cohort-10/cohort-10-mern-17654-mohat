import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { AuthContext, SignInAfterSignupError } from "./AuthContext.js";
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


  const operationRef = useRef(0);
  
  const tokenRef = useRef(null);

  const clearSession = useCallback(() => {
    clearStoredToken(tokenRef.current);
    tokenRef.current = null;
    setAuthToken(null);
    setUser(null);
    setStatus("anonymous");
  }, []);

  const startSession = useCallback((nextUser, token) => {
    tokenRef.current = token;
    setAuthToken(token);
    storeToken(token);
    setUser(nextUser);
    setStatus("authenticated");
  }, []);


  useEffect(() => {
    setUnauthorizedHandler((rejectedToken) => {
      if (rejectedToken === tokenRef.current) {
        clearSession();
      }
    });
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // Restore the session after a page reload
  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      return undefined;
    }

    const controller = new AbortController();
    const restoreId = operationRef.current;
   
    const isCurrent = () =>
      !controller.signal.aborted && operationRef.current === restoreId;

    tokenRef.current = token;
    setAuthToken(token);
    authService
      .fetchCurrentUser(controller.signal)
      .then((currentUser) => {
        if (isCurrent()) {
          setUser(currentUser);
          setStatus("authenticated");
        }
      })
      .catch((error) => {
        if (!isCurrent()) {
          return;
        }
        if (error instanceof ApiError && error.status === UNAUTHORIZED_STATUS) {
          clearSession();
          return;
        }
        // Server not reachable: keep the stored token so a reload can restore the session
        tokenRef.current = null;
        setAuthToken(null);
        setStatus("anonymous");
      });

    return () => controller.abort();
  }, [clearSession]);

  const signInWith = useCallback(
    async (credentials, operationId) => {
      const { user: nextUser, token } = await authService.login(credentials);
      if (operationRef.current === operationId) {
        startSession(nextUser, token);
      }
    },
    [startSession],
  );

  const signIn = useCallback(
    (credentials) => {
      operationRef.current += 1;
      return signInWith(credentials, operationRef.current);
    },
    [signInWith],
  );

  const signUp = useCallback(
    async ({ name, email, password }) => {
      operationRef.current += 1;
      const operationId = operationRef.current;

      await authService.signup({ name, email, password });
      if (operationRef.current !== operationId) {
        return;
      }

      try {
        await signInWith({ email, password }, operationId);
      } catch (error) {
        throw new SignInAfterSignupError(error);
      }
    },
    [signInWith],
  );

  const signOut = useCallback(() => {
    operationRef.current += 1;
    clearSession();
  }, [clearSession]);

  const value = useMemo(
    () => ({ user, status, signIn, signUp, signOut }),
    [user, status, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export default AuthProvider;
