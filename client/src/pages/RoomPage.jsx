import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getMyLoans } from '../api/loans.js';
import { getRoomByQr } from '../api/rooms.js';
import Button from '../components/ui/Button.jsx';
import LoadError from '../components/ui/LoadError.jsx';
import ReturnStep, { ErrorBox, InfoBox } from '../features/return/ReturnStep.jsx';
import { loanForRoom } from '../features/return/returnFormat.js';

// "Room D569 · Karaportti · Building D"
function roomTitle(room) {
  return `Room ${room.name} · ${room.campus.name} · Building ${room.building.name}`;
}

// S12 · Room door QR: the page a scanned door label opens (/r/:qrToken), after login.
// With an open loan whose items belong in this room, "Return items to this room" opens the
// return page on step 2: the door scan counts as the room scan of step 1.
// Without one, the page only explains that borrowing starts from the furniture's own sticker.
export default function RoomPage() {
  const { qrToken } = useParams();
  const navigate = useNavigate();
  // Counts "Try again" clicks; a new value (or another token) loads the page again.
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${qrToken}#${attempt}`;
  const [result, setResult] = useState({ key: null, room: null, loan: null, error: null });

  const loading = result.key !== requestKey;

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([getRoomByQr(qrToken, options), getMyLoans(options)])
      .then(([room, { open }]) => {
        setResult({ key: requestKey, room, loan: loanForRoom(open, room.id), error: null });
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setResult({ key: requestKey, room: null, loan: null, error });
        }
      });
    return () => controller.abort();
  }, [requestKey, qrToken]);

  if (loading) {
    return (
      <p role="status" className="text-sm text-muted">
        Loading…
      </p>
    );
  }

  const { room, loan, error } = result;

  // Unknown token (404), or text the server refuses as a token (400).
  if (error && (error.status === 404 || error.status === 400)) {
    return (
      <ReturnStep title="Room">
        <ErrorBox className="mt-4">Room not found.</ErrorBox>
      </ReturnStep>
    );
  }

  if (error) {
    return (
      <ReturnStep title="Room">
        <LoadError
          phone
          className="mt-4"
          message="Couldn't load this room."
          onRetry={() => setAttempt((value) => value + 1)}
        />
      </ReturnStep>
    );
  }

  if (!loan) {
    return (
      <ReturnStep title={roomTitle(room)}>
        <InfoBox className="mt-4">To borrow, scan the sticker on the furniture itself.</InfoBox>
      </ReturnStep>
    );
  }

  // The token goes in the router state, not in the /return address. The room is passed too,
  // so step 2 can show "In room D569 ✓" without loading it again.
  function startReturn() {
    navigate(`/return/${loan.id}`, {
      state: { roomQrToken: qrToken, room: { id: room.id, name: room.name } },
    });
  }

  return (
    <ReturnStep
      title={roomTitle(room)}
      footer={
        <Button fullWidth onClick={startReturn}>
          Return items to this room
        </Button>
      }
    >
      <InfoBox className="mt-4">You have items to return to {room.name}.</InfoBox>
    </ReturnStep>
  );
}
