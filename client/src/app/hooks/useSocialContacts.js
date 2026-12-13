import { useQuery } from '@tanstack/react-query';
import api from '../../services/api';

export default function useSocialContacts() {
  const { data } = useQuery({
    queryKey: ['social-contacts'],
    queryFn: async () => {
      const response = await api.get('/social-contacts');
      return response.data.data.socialContacts;
    },
    staleTime: 300000,
  });
  return data;
}