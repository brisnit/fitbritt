import { Image, type ImageProps } from 'expo-image';
import { usePhotoUri } from '../services/photos';

/** A photo the person added, by its saved name. */
export const Photo = ({ name, ...rest }: Omit<ImageProps, 'source'> & { name: string }) => <Image source={usePhotoUri(name)} contentFit="cover" {...rest} />;
