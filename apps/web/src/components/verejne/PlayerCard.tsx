import Image from 'next/image';
import type { PublicPlayerDto } from '@fkknv/shared';
import { publicPhotoSrc } from '@/lib/verejne/public-api';
import PlayerJersey from './PlayerJersey';

/** Verejná karta hráča: iba krstné meno, družstvo a znak klubu; fotka LEN ak existuje photoUrl (súhlas), inak silueta. */
export default function PlayerCard({ player, teamName }: { player: PublicPlayerDto; teamName: string }) {
  return (
    <article className={`pcard${player.photoUrl ? ' has-photo' : ''}`} aria-label={player.firstName}>
      {player.photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="pcard-img" src={publicPhotoSrc(player.photoUrl)} alt={player.firstName} width={300} height={400} loading="lazy" decoding="async" />
      ) : (
        <PlayerJersey number={player.jerseyNumber} />
      )}
      <span className="pcard-tag">{teamName.replace(/\s+/g, ' ')}</span>
      <Image className="pcard-crest" src="/logo.png" alt="" width={20} height={32} />
      {player.photoUrl && player.jerseyNumber != null && <span className="pcard-num" aria-label={`Číslo dresu ${player.jerseyNumber}`}>{player.jerseyNumber}</span>}
      <span className="pcard-name">
        <b>{player.firstName}</b>
        <small>FK Košická Nová Ves</small>
      </span>
    </article>
  );
}
