import { useState } from 'react';
import { APP_NAME } from '../../config';
import * as actions from '../../db/actions';
import { db } from '../../db/instance';
import { requestPersistence } from '../../storage-safety';
import { S } from '../../strings';
import { ActionBar, TextField } from '../parts';
import { RestoreButton } from '../RestoreButton';
import { Screen } from '../Screen';
import { UpdateNotice } from '../UpdateNotice';
import { useAction } from '../useAction';

/** First run: the shop's name, and the app is ready. */
export function Welcome() {
  const [name, setName] = useState('');
  const { busy, error, run } = useAction();
  const start = () =>
    run(async () => {
      await actions.setUpShop(db, name.trim());
      void requestPersistence();
    });

  return (
    <Screen
      head={{ top: S.welcome.top, big: APP_NAME, sub: S.welcome.sub }}
      bar={
        <ActionBar
          message={error ?? S.welcome.shopHint} tone={error ? 'red' : 'blue'} buttonTone="blue"
          button={S.welcome.start} disabled={busy || !name.trim()} onPress={start}
        />
      }
    >
      <UpdateNotice />
      <TextField label={S.welcome.shopName} value={name} onChange={setName} autoFocus />
      <RestoreButton label={S.welcome.haveBackup} />
    </Screen>
  );
}
