import { useState } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import AuthProvider from './AuthProvider.jsx';
import { AuthContext, SignInAfterSignupError, useAuth } from './AuthContext.js';
import ProtectedRoute from '../components/ProtectedRoute.jsx';
import * as apiClient from '../services/apiClient.js';
import * as authService from '../services/authService.js';
import { getStoredToken, storeToken } from '../services/tokenStorage.js';

jest.mock('../services/authService.js');

const USER = { id: 1, name: 'Mohit', email: 'mohit@test.com' };
const OTHER_USER = { id: 2, name: 'Sara', email: 'sara@test.com' };
const CREDENTIALS = { email: 'mohit@test.com', password: 'secret1234' };

/** A promise that the test resolves or rejects by hand, to control the order of slow requests. */
const deferred = () => {
  const handle = {};
  handle.promise = new Promise((resolve, reject) => {
    handle.resolve = resolve;
    handle.reject = reject;
  });
  return handle;
};

/** Shows the session and gives buttons for every action, so tests can drive the provider. */
const Probe = () => {
  const { user, status, signIn, signUp, signOut } = useAuth();
  const [failure, setFailure] = useState('');

  const run = (action) => async () => {
    try {
      await action();
    } catch (error) {
      setFailure(`${error.name}: ${error.message}`);
    }
  };

  return (
    <div>
      <p data-testid="status">{status}</p>
      <p data-testid="user">{user ? user.name : 'nobody'}</p>
      <p data-testid="failure">{failure}</p>
      <button onClick={run(() => signIn(CREDENTIALS))}>sign in</button>
      <button onClick={run(() => signUp({ name: 'Mohit', ...CREDENTIALS }))}>sign up</button>
      <button onClick={signOut}>sign out</button>
    </div>
  );
};

const renderProvider = () =>
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>
  );

const expectStatus = (status) => waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent(status));

/** Gives pending promise callbacks the chance to run. */
const settle = () => act(async () => {});

describe('AuthProvider', () => {
  beforeEach(() => {
    authService.fetchCurrentUser.mockReset();
    authService.login.mockReset();
    authService.signup.mockReset();
  });

  afterEach(() => {
    apiClient.setAuthToken(null);
  });

  describe('on page load', () => {
    it('starts signed out when there is no stored token, without calling the server', () => {
      renderProvider();

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(authService.fetchCurrentUser).not.toHaveBeenCalled();
    });

    it('restores the session from a stored token', async () => {
      storeToken('stored-token');
      authService.fetchCurrentUser.mockResolvedValue(USER);

      renderProvider();
      expect(screen.getByTestId('status')).toHaveTextContent('loading');

      await expectStatus('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('Mohit');
    });

    it('sends the stored token with the restore request', async () => {
      const setAuthToken = jest.spyOn(apiClient, 'setAuthToken');
      storeToken('stored-token');
      authService.fetchCurrentUser.mockResolvedValue(USER);

      renderProvider();

      await expectStatus('authenticated');
      expect(setAuthToken).toHaveBeenCalledWith('stored-token');
    });

    it('drops a token the server rejects', async () => {
      storeToken('expired-token');
      authService.fetchCurrentUser.mockRejectedValue(new apiClient.ApiError('Invalid or expired token', 401));

      renderProvider();

      await expectStatus('anonymous');
      expect(getStoredToken()).toBeNull();
    });

    it('keeps the token when the server can not be reached, so a reload can restore the session', async () => {
      storeToken('valid-token');
      authService.fetchCurrentUser.mockRejectedValue(new apiClient.ApiError('Could not reach the server.', 0));

      renderProvider();

      await expectStatus('anonymous');
      expect(getStoredToken()).toBe('valid-token');
    });

    it('ignores a late answer after the page was left', async () => {
      storeToken('stored-token');
      const restore = deferred();
      authService.fetchCurrentUser.mockReturnValue(restore.promise);

      const { unmount } = renderProvider();
      unmount();

      await act(async () => {
        restore.resolve(USER);
      });
      expect(getStoredToken()).toBe('stored-token');
    });

    it('does not delete a token that another tab saved while the restore was running', async () => {
      storeToken('old-token');
      const restore = deferred();
      authService.fetchCurrentUser.mockReturnValue(restore.promise);
      renderProvider();

      storeToken('token-of-other-tab');
      await act(async () => {
        restore.reject(new apiClient.ApiError('Invalid or expired token', 401));
      });

      await expectStatus('anonymous');
      expect(getStoredToken()).toBe('token-of-other-tab');
    });

    it('does not let a slow restore override a newer sign in', async () => {
      storeToken('old-token');
      const restore = deferred();
      authService.fetchCurrentUser.mockReturnValue(restore.promise);
      authService.login.mockResolvedValue({ user: OTHER_USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');
      await act(async () => {
        restore.resolve(USER);
      });

      expect(screen.getByTestId('user')).toHaveTextContent('Sara');
      expect(getStoredToken()).toBe('new-token');
    });

    it('does not let a slow rejected restore end a newer session', async () => {
      storeToken('old-token');
      const restore = deferred();
      authService.fetchCurrentUser.mockReturnValue(restore.promise);
      authService.login.mockResolvedValue({ user: OTHER_USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');
      await act(async () => {
        restore.reject(new apiClient.ApiError('Invalid or expired token', 401));
      });

      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(getStoredToken()).toBe('new-token');
    });
  });

  describe('signing in and out', () => {
    it('stores the token and signs the user in', async () => {
      authService.login.mockResolvedValue({ user: USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));

      await expectStatus('authenticated');
      expect(authService.login).toHaveBeenCalledWith(CREDENTIALS);
      expect(getStoredToken()).toBe('new-token');
      expect(screen.getByTestId('user')).toHaveTextContent('Mohit');
    });

    it('lets a failed sign in reach the caller and stays signed out', async () => {
      authService.login.mockRejectedValue(new apiClient.ApiError('Invalid email or password', 401));
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));

      await waitFor(() => expect(screen.getByTestId('failure')).toHaveTextContent('Invalid email or password'));
      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(getStoredToken()).toBeNull();
    });

    it('creates the account first and then signs in with the same details', async () => {
      authService.signup.mockResolvedValue(USER);
      authService.login.mockResolvedValue({ user: USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign up' }));

      await expectStatus('authenticated');
      expect(authService.signup).toHaveBeenCalledWith({ name: 'Mohit', ...CREDENTIALS });
      expect(authService.login).toHaveBeenCalledWith(CREDENTIALS);
    });

    it('does not sign in when creating the account fails', async () => {
      authService.signup.mockRejectedValue(new apiClient.ApiError('Email is already registered', 409));
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign up' }));

      await waitFor(() => expect(screen.getByTestId('failure')).toHaveTextContent('already registered'));
      expect(authService.login).not.toHaveBeenCalled();
    });

    it('says the account exists when only the sign in after sign up fails', async () => {
      authService.signup.mockResolvedValue(USER);
      authService.login.mockRejectedValue(new apiClient.ApiError('Too many attempts', 429));
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign up' }));

      await waitFor(() =>
        expect(screen.getByTestId('failure')).toHaveTextContent(
          `${SignInAfterSignupError.name}: Your account was created, but signing in failed.`
        )
      );
      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
    });

    it('does not bring back an older account after the new token could not be saved', async () => {
      storeToken('token-of-older-account');
      authService.fetchCurrentUser.mockRejectedValue(new apiClient.ApiError('Could not reach the server.', 0));
      authService.login.mockResolvedValue({ user: OTHER_USER, token: 'token-of-new-account' });
      const user = userEvent.setup();
      renderProvider();
      await expectStatus('anonymous');
      expect(getStoredToken()).toBe('token-of-older-account');

      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Quota exceeded');
      });
      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');
      expect(screen.getByTestId('user')).toHaveTextContent('Sara');
      expect(getStoredToken()).toBeNull();

      await user.click(screen.getByRole('button', { name: 'sign out' }));
      expect(getStoredToken()).toBeNull();
    });

    it('clears the session on sign out', async () => {
      authService.login.mockResolvedValue({ user: USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();
      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');

      await user.click(screen.getByRole('button', { name: 'sign out' }));

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(screen.getByTestId('user')).toHaveTextContent('nobody');
      expect(getStoredToken()).toBeNull();
    });

    it('does not delete the token of another tab on sign out', async () => {
      authService.login.mockResolvedValue({ user: USER, token: 'token-of-this-tab' });
      const user = userEvent.setup();
      renderProvider();
      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');

      storeToken('token-of-other-tab');
      await user.click(screen.getByRole('button', { name: 'sign out' }));

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(getStoredToken()).toBe('token-of-other-tab');
    });
  });

  describe('results that arrive too late', () => {
    it('ignores a sign in that finishes after a newer sign in', async () => {
      const slow = deferred();
      authService.login
        .mockReturnValueOnce(slow.promise)
        .mockResolvedValueOnce({ user: OTHER_USER, token: 'newer-token' });
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');
      await act(async () => {
        slow.resolve({ user: USER, token: 'older-token' });
      });

      expect(screen.getByTestId('user')).toHaveTextContent('Sara');
      expect(getStoredToken()).toBe('newer-token');
    });

    it('ignores a sign in that finishes after the user signed out', async () => {
      const slow = deferred();
      authService.login.mockReturnValue(slow.promise);
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await user.click(screen.getByRole('button', { name: 'sign out' }));
      await act(async () => {
        slow.resolve({ user: USER, token: 'late-token' });
      });

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(getStoredToken()).toBeNull();
    });

    it('does not sign in after a sign up that was replaced while the account was being created', async () => {
      const slow = deferred();
      authService.signup.mockReturnValue(slow.promise);
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign up' }));
      await user.click(screen.getByRole('button', { name: 'sign out' }));
      await act(async () => {
        slow.resolve(USER);
      });

      expect(authService.login).not.toHaveBeenCalled();
      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
    });

    it('does not start a session when the user signed out while the sign up was signing in', async () => {
      const slowLogin = deferred();
      authService.signup.mockResolvedValue(USER);
      authService.login.mockReturnValue(slowLogin.promise);
      const user = userEvent.setup();
      renderProvider();

      await user.click(screen.getByRole('button', { name: 'sign up' }));
      await waitFor(() => expect(authService.login).toHaveBeenCalled());
      await user.click(screen.getByRole('button', { name: 'sign out' }));
      await act(async () => {
        slowLogin.resolve({ user: USER, token: 'late-token' });
      });

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(getStoredToken()).toBeNull();
    });
  });

  describe('when the server rejects a token during use', () => {
    const signInAndGetHandler = async () => {
      const registerHandler = jest.spyOn(apiClient, 'setUnauthorizedHandler');
      authService.login.mockResolvedValue({ user: USER, token: 'new-token' });
      const user = userEvent.setup();
      renderProvider();
      await user.click(screen.getByRole('button', { name: 'sign in' }));
      await expectStatus('authenticated');
      return registerHandler.mock.calls.filter(([handler]) => handler !== null).at(-1)[0];
    };

    it('ends the session when the rejected token is the one in use', async () => {
      const onUnauthorized = await signInAndGetHandler();

      act(() => onUnauthorized('new-token'));

      expect(screen.getByTestId('status')).toHaveTextContent('anonymous');
      expect(getStoredToken()).toBeNull();
    });

    it('ignores the rejection of an older token', async () => {
      const onUnauthorized = await signInAndGetHandler();

      act(() => onUnauthorized('some-older-token'));
      await settle();

      expect(screen.getByTestId('status')).toHaveTextContent('authenticated');
      expect(getStoredToken()).toBe('new-token');
    });
  });

  it('refuses to be used outside of the provider', () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    expect(() => render(<Probe />)).toThrow('useAuth must be used inside AuthProvider');
  });
});

describe('ProtectedRoute', () => {
  const SignInMarker = () => {
    const location = useLocation();
    return <p>sign in page, wanted {location.state?.from?.pathname}</p>;
  };

  const renderAt = (status, path = '/notes') =>
    render(
      <AuthContext.Provider value={{ user: null, status, signIn: jest.fn(), signUp: jest.fn(), signOut: jest.fn() }}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/login" element={<SignInMarker />} />
            <Route element={<ProtectedRoute />}>
              <Route path="/notes" element={<p>private notes</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    );

  it('shows a loading message while the session is being restored', () => {
    renderAt('loading');

    expect(screen.getByRole('status')).toHaveTextContent('Opening your notes');
    expect(screen.queryByText('private notes')).not.toBeInTheDocument();
  });

  it('sends visitors who are signed out to the sign in page and remembers where they were going', () => {
    renderAt('anonymous');

    expect(screen.getByText('sign in page, wanted /notes')).toBeInTheDocument();
    expect(screen.queryByText('private notes')).not.toBeInTheDocument();
  });

  it('shows the page to a signed in user', () => {
    renderAt('authenticated');

    expect(screen.getByText('private notes')).toBeInTheDocument();
  });
});